const contractAddress = "0x5FbDB2315678afecb367f032d93F642f64180aa3";
const expectedChainId = "31337";

const contractABI = [
  "function policyCount() view returns (uint256)",
  "function getPolicy(uint256 policyId) view returns (tuple(address insurer,address client,address assessor,string carInfo,uint256 premium,uint256 maxCoverage,uint256 claimAmount,string reason,uint8 state))",
  "function createPolicy(address client,address assessor,string carInfo,uint256 premium) payable returns (uint256)",
  "function buyPolicy(uint256 policyId) payable",
  "function submitClaim(uint256 policyId,uint256 claimAmount,string reason)",
  "function approveClaim(uint256 policyId)",
  "function rejectClaim(uint256 policyId)",
  "function cancelByInsurer(uint256 policyId)",
  "function cancelByClient(uint256 policyId)",
  "function authorizedInsurer() view returns (address)",
  "event PolicyCreated(uint256 indexed policyId,address indexed insurer,address indexed client,address assessor,uint256 premium,uint256 maxCoverage)",
  "event PolicyBought(uint256 indexed policyId)",
  "event ClaimSubmitted(uint256 indexed policyId,uint256 claimAmount,string reason)",
  "event ClaimApproved(uint256 indexed policyId,uint256 clientPayment,uint256 insurerPayment)",
  "event ClaimRejected(uint256 indexed policyId,uint256 insurerPayment)",
  "event PolicyCancelledByInsurer(uint256 indexed policyId,uint256 insurerPayment)",
  "event PolicyCancelledByClient(uint256 indexed policyId,uint256 clientRefund,uint256 insurerPayment)",
];

const policyStates = [
  "Sukurtas",
  "Aktyvus",
  "Pateiktas žalos prašymas",
  "Žala išmokėta",
  "Žala atmesta",
  "Atšauktas",
];

const policyStateClasses = [
  "created",
  "active",
  "claimsubmitted",
  "paidout",
  "rejected",
  "cancelled",
];

const $ = (id) => document.getElementById(id);

const elements = {
  connectBtn: $("connectBtn"),
  networkBadge: $("networkBadge"),
  networkValue: $("networkValue"),
  accountValue: $("accountValue"),
  roleValue: $("roleValue"),
  contractValue: $("contractValue"),
  connectionStatus: $("connectionStatus"),
  globalMessage: $("globalMessage"),

  policyId: $("policyId"),
  loadPolicyBtn: $("loadPolicyBtn"),
  latestBtn: $("latestBtn"),
  policyCount: $("policyCount"),
  policyTitle: $("policyTitle"),
  policyEmpty: $("policyEmpty"),
  policyDetails: $("policyDetails"),
  stateBadge: $("stateBadge"),

  carInfo: $("carInfo"),
  premium: $("premium"),
  coverage: $("coverage"),
  claimAmount: $("claimAmount"),
  claimReason: $("claimReason"),
  insurer: $("insurer"),
  client: $("client"),
  assessor: $("assessor"),

  createSection: $("createSection"),
  createForm: $("createForm"),
  newClient: $("newClient"),
  newAssessor: $("newAssessor"),
  newCar: $("newCar"),
  newPremium: $("newPremium"),
  newReserve: $("newReserve"),
  createBtn: $("createBtn"),

  noActionsMessage: $("noActionsMessage"),
  buyAction: $("buyAction"),
  claimAction: $("claimAction"),
  approveAction: $("approveAction"),
  rejectAction: $("rejectAction"),
  cancelInsurerAction: $("cancelInsurerAction"),
  cancelClientAction: $("cancelClientAction"),

  buyBtn: $("buyBtn"),
  claimForm: $("claimForm"),
  claimValue: $("claimValue"),
  claimReasonInput: $("claimReasonInput"),
  claimBtn: $("claimBtn"),
  approveBtn: $("approveBtn"),
  rejectBtn: $("rejectBtn"),
  cancelInsurerBtn: $("cancelInsurerBtn"),
  cancelClientBtn: $("cancelClientBtn"),

  txOverlay: $("txOverlay"),
  txTitle: $("txTitle"),
  txText: $("txText"),
  walletBalance: $("walletBalance"),
  transactionHistory: $("transactionHistory"),
  closeMessageBtn: $("closeMessageBtn"),
};

let provider = null;
let signer = null;
let contract = null;
let currentAccount = null;
let currentPolicyId = null;
let currentPolicy = null;
let authorizedInsurer = null;
let currentAccountRoles = [];
let correctNetwork = false;
let transactionPending = false;
let connectionVersion = 0;
let networkCheckInProgress = false;

function setText(element, value) {
  if (element) element.textContent = value;
}

function setVisible(element, visible) {
  if (!element) return;
  element.hidden = !visible;
  element.classList.toggle("hidden", !visible);
}

function shortenAddress(address) {
  return address ? `${address.slice(0, 6)}...${address.slice(-4)}` : "—";
}

function formatETH(value) {
  return `${ethers.formatEther(value)} ETH`;
}

function getNetworkName(chainId) {
  if (chainId === "31337") return "Hardhat Local";
  if (chainId === "11155111") return "Sepolia";
  return `Nežinomas tinklas (${chainId})`;
}

function isContractAddressConfigured() {
  return ethers.isAddress(contractAddress);
}

function isConnected() {
  return Boolean(currentAccount && signer && contract && correctNetwork);
}

function showMessage(message, type = "error") {
  const box = elements.globalMessage;
  const text = $("globalMessageText");
  if (!box || !text) return;

  const colors = {
    error: "#c62828",
    success: "#2e7d32",
    warning: "#ef6c00",
    info: "#1565c0",
  };

  text.textContent = message;
  box.className = "global-message";
  box.style.background = colors[type] || colors.info;
  box.classList.remove("hidden");
}

function hideMessage() {
  elements.globalMessage?.classList.add("hidden");
}

function showTransaction(title, text) {
  setText(elements.txTitle, title);
  setText(elements.txText, text);
  setVisible(elements.txOverlay, true);
}

function hideTransaction() {
  setVisible(elements.txOverlay, false);
}

function updateNetworkBadge(chainId) {
  if (!elements.networkBadge) return;
  elements.networkBadge.textContent = getNetworkName(chainId);
  elements.networkBadge.className = `badge ${
    chainId === expectedChainId ? "success" : "danger"
  }`;
}

async function updateWalletBalance() {
  if (!elements.walletBalance) return;

  if (!provider || !currentAccount || !correctNetwork) {
    setText(elements.walletBalance, "— ETH");
    return;
  }

  try {
    const balance = await provider.getBalance(currentAccount);
    setText(
      elements.walletBalance,
      `${Number(ethers.formatEther(balance)).toFixed(4)} ETH`,
    );
  } catch (error) {
    console.error("Balanso gavimo klaida:", error);
    setText(elements.walletBalance, "Nepavyko įkelti balanso");
  }
}

function clearPolicy() {
  currentPolicy = null;
  currentPolicyId = null;

  setText(elements.policyTitle, "Pasirinkite polisą");
  setText(elements.stateBadge, "—");

  if (elements.stateBadge) {
    elements.stateBadge.className = "badge neutral";
  }

  setVisible(elements.policyEmpty, true);
  setVisible(elements.policyDetails, false);

  updateRoleLabel();
  updateActionVisibility();
}

function displayPolicy(policy, id) {
  const state = Number(policy.state);

  setText(elements.policyTitle, `Polisas #${id}`);
  setText(elements.stateBadge, policyStates[state] || "Nežinoma būsena");

  setText(elements.carInfo, policy.carInfo);
  setText(elements.premium, formatETH(policy.premium));
  setText(elements.coverage, formatETH(policy.maxCoverage));
  setText(elements.claimAmount, formatETH(policy.claimAmount));
  setText(elements.claimReason, policy.reason || "Nenurodyta");

  setText(elements.insurer, shortenAddress(policy.insurer));
  setText(elements.client, shortenAddress(policy.client));
  setText(elements.assessor, shortenAddress(policy.assessor));

  if (elements.stateBadge) {
    elements.stateBadge.className = `badge ${
      policyStateClasses[state] || "neutral"
    }`;
  }

  setVisible(elements.policyEmpty, false);
  setVisible(elements.policyDetails, true);
}

function resetContractConnection() {
  signer = null;
  contract = null;
  authorizedInsurer = null;
  correctNetwork = false;
  currentAccountRoles = [];
  clearPolicy();
}

async function connectWallet() {
  try {
    if (!window.ethereum) {
      showMessage("MetaMask nerasta. Įdiekite MetaMask naršyklėje.");
      return;
    }

    const accounts = await window.ethereum.request({
      method: "eth_requestAccounts",
    });

    if (!accounts?.length) {
      showMessage("MetaMask paskyra nepasirinkta.", "warning");
      return;
    }

    await initializeConnection(accounts[0]);
  } catch (error) {
    handleError(error);
  }
}

async function initializeConnection(account) {
  const version = ++connectionVersion;

  try {
    currentAccount = ethers.getAddress(account);
    currentAccountRoles = [];
    signer = null;
    contract = null;
    authorizedInsurer = null;
    correctNetwork = false;

    setText(elements.roleValue, "Nustatomi vaidmenys...");
    setText(elements.accountValue, shortenAddress(currentAccount));
    setText(elements.connectionStatus, "Tikrinamas prisijungimas...");

    provider = new ethers.BrowserProvider(window.ethereum);

    const chainHex = await window.ethereum.request({
      method: "eth_chainId",
    });

    const chainId = BigInt(chainHex).toString();
    if (version !== connectionVersion) return;

    correctNetwork = chainId === expectedChainId;
    setText(elements.networkValue, getNetworkName(chainId));
    updateNetworkBadge(chainId);

    setText(
      elements.contractValue,
      isContractAddressConfigured()
        ? shortenAddress(contractAddress)
        : "Nesukonfigūruota",
    );

    if (elements.connectBtn) {
      elements.connectBtn.textContent = "Piniginė prijungta";
    }

    if (!correctNetwork) {
      resetContractConnection();
      setText(elements.connectionStatus, "Netinkamas tinklas");
      elements.connectionStatus?.classList.add("danger");
      setText(elements.policyCount, "—");
      setText(elements.roleValue, "Netinkamas tinklas");
      setText(elements.walletBalance, "— ETH");
      await updateTransactionHistory();

      showMessage(
        `Pasirinkite Hardhat Local tinklą (31337). Dabartinis: ${getNetworkName(
          chainId,
        )}.`,
        "warning",
      );
      return;
    }

    if (!isContractAddressConfigured()) {
      throw new Error("Neteisingas išmaniosios sutarties adresas.");
    }

    const code = await provider.getCode(contractAddress);
    if (version !== connectionVersion) return;

    if (!code || code === "0x") {
      throw new Error("Nurodytu adresu išmanioji sutartis nerasta.");
    }

    signer = await provider.getSigner(currentAccount);
    contract = new ethers.Contract(contractAddress, contractABI, signer);

    authorizedInsurer = await contract.authorizedInsurer();
    if (version !== connectionVersion) return;

    if (!ethers.isAddress(authorizedInsurer)) {
      throw new Error("Sutartis grąžino neteisingą draudiko adresą.");
    }

    setText(elements.connectionStatus, "Prijungta");
    elements.connectionStatus?.classList.add("success");

    await updatePolicyCount();
    if (version !== connectionVersion) return;

    await updateWalletBalance();
    if (version !== connectionVersion) return;

    await updateTransactionHistory();
    if (version !== connectionVersion) return;

    await updateAccountRoles();
    if (version !== connectionVersion) return;

    if (currentPolicyId !== null) {
      await loadPolicy(currentPolicyId);
    } else {
      clearPolicy();
    }

    updateActionVisibility();

    console.log("Prisijungimas sėkmingas.");
    console.log("Paskyra:", currentAccount);
    console.log("Tinklas:", chainId);
    console.log("Sutartis:", contractAddress);
    console.log("Įgaliotas draudikas:", authorizedInsurer);
  } catch (error) {
    if (version !== connectionVersion) return;

    console.error("Prisijungimo klaida:", error);
    resetContractConnection();
    setText(elements.connectionStatus, "Prisijungimo klaida");
    setText(elements.policyCount, "Klaida");
    handleError(error);
  }
}

async function updatePolicyCount() {
  if (!contract || !correctNetwork) {
    setText(elements.policyCount, "—");
    return;
  }

  try {
    const count = await contract.policyCount();
    setText(elements.policyCount, count.toString());
  } catch (error) {
    console.error("Polisų skaičiaus klaida:", error);
    setText(elements.policyCount, "Klaida");
  }
}

async function loadPolicy(id) {
  try {
    if (!contract || !correctNetwork) {
      showMessage(
        "Pirmiausia prisijunkite prie Hardhat Local tinklo.",
        "warning",
      );
      return;
    }

    if (!/^[1-9]\d*$/.test(String(id))) {
      showMessage("Neteisingas poliso ID.");
      return;
    }

    const policyId = BigInt(id);
    const count = await contract.policyCount();

    if (policyId > count) {
      showMessage(`Polisas #${id} neegzistuoja. Sukurta polisų: ${count}.`);
      return;
    }

    const policy = await contract.getPolicy(policyId);

    currentPolicyId = policyId.toString();
    currentPolicy = policy;

    displayPolicy(policy, currentPolicyId);
    updateActionVisibility();

    console.log("Įkeltas polisas:", currentPolicyId, policy);
  } catch (error) {
    handleError(error);
  }
}

async function loadLatestPolicy() {
  try {
    if (!contract || !correctNetwork) {
      showMessage("Pirmiausia prisijunkite prie tinkamo tinklo.", "warning");
      return;
    }

    const count = await contract.policyCount();

    if (count === 0n) {
      showMessage("Dar nėra sukurtų polisų.", "warning");
      return;
    }

    await loadPolicy(count.toString());
    if (elements.policyId) elements.policyId.value = count.toString();
  } catch (error) {
    handleError(error);
  }
}

function updateRoleLabel() {
  if (!currentAccount) {
    setText(elements.roleValue, "Neprijungta");
  } else if (!correctNetwork) {
    setText(elements.roleValue, "Netinkamas tinklas");
  } else {
    setText(
      elements.roleValue,
      currentAccountRoles.length
        ? currentAccountRoles.join(", ")
        : "Neturi priskirto vaidmens",
    );
  }
}

async function updateAccountRoles() {
  if (!contract || !correctNetwork || !currentAccount) {
    currentAccountRoles = [];
    updateRoleLabel();
    updateActionVisibility();
    return;
  }

  try {
    setText(elements.roleValue, "Nustatomi vaidmenys...");

    const address = currentAccount.toLowerCase();
    const insurer = authorizedInsurer.toLowerCase();
    const roles = new Set();

    if (address === insurer) roles.add("Draudikas");

    const count = await contract.policyCount();

    for (let i = 1n; i <= count; i++) {
      const policy = await contract.getPolicy(i);

      if (policy.client.toLowerCase() === address) {
        roles.add("Klientas");
      }

      if (policy.assessor.toLowerCase() === address) {
        roles.add("Žalų vertintojas");
      }
    }

    currentAccountRoles = [...roles];
    updateRoleLabel();
    updateActionVisibility();
  } catch (error) {
    console.error("Vaidmenų nustatymo klaida:", error);
    setText(elements.roleValue, "Nepavyko nustatyti vaidmenų");
  }
}

function updateActionVisibility() {
  const connected = isConnected();
  const policy = currentPolicy;
  const account = currentAccount?.toLowerCase();

  let insurer = false;
  let client = false;
  let assessor = false;
  let state = -1;

  if (connected && policy && account) {
    insurer = account === policy.insurer.toLowerCase();
    client = account === policy.client.toLowerCase();
    assessor = account === policy.assessor.toLowerCase();
    state = Number(policy.state);
  }

  const canCreate = connected && account === authorizedInsurer?.toLowerCase();

  const canCancelInsurer = connected && insurer && state === 0;
  const canBuy = connected && client && state === 0;
  const canClaim = connected && client && state === 1;
  const canCancelClient = connected && client && state === 1;
  const canAssess = connected && assessor && state === 2;

  setVisible(elements.createSection, canCreate);
  setVisible(elements.buyAction, canBuy);
  setVisible(elements.claimAction, canClaim);
  setVisible(elements.cancelClientAction, canCancelClient);
  setVisible(elements.cancelInsurerAction, canCancelInsurer);
  setVisible(elements.approveAction, canAssess);
  setVisible(elements.rejectAction, canAssess);

  const hasAction =
    canCreate ||
    canBuy ||
    canClaim ||
    canAssess ||
    canCancelInsurer ||
    canCancelClient;

  setVisible(elements.noActionsMessage, connected && !hasAction);

  const disabled = transactionPending;

  [
    [elements.createBtn, canCreate],
    [elements.buyBtn, canBuy],
    [elements.claimBtn, canClaim],
    [elements.approveBtn, canAssess],
    [elements.rejectBtn, canAssess],
    [elements.cancelInsurerBtn, canCancelInsurer],
    [elements.cancelClientBtn, canCancelClient],
  ].forEach(([button, allowed]) => {
    if (button) button.disabled = !allowed || disabled;
  });
}

async function executeTransaction(title, action) {
  if (!isConnected()) {
    showMessage("Nėra tinkamo prisijungimo prie išmaniosios sutarties.");
    return false;
  }

  if (transactionPending) {
    showMessage("Kita transakcija dar vykdoma. Palaukite.", "warning");
    return false;
  }

  transactionPending = true;
  updateActionVisibility();

  try {
    showTransaction(title, "Patvirtinkite transakciją MetaMask piniginėje.");

    const tx = await action();

    setText(elements.txTitle, "Transakcija pateikta");
    setText(elements.txText, "Laukiama tinklo patvirtinimo...");

    console.log("Transakcija pateikta:", tx.hash);

    const receipt = await tx.wait();

    if (!receipt || receipt.status !== 1) {
      throw new Error("Transakcija nebuvo sėkmingai patvirtinta.");
    }

    const gasPrice = receipt.gasPrice ?? receipt.effectiveGasPrice;

    if (gasPrice != null) {
      const fee = receipt.gasUsed * gasPrice;

      console.log("========== TRANSAKCIJOS REZULTATAI ==========");
      console.log("Veiksmas:", title);
      console.log("Transaction hash:", receipt.hash);
      console.log("Bloko numeris:", receipt.blockNumber);
      console.log("Gas used:", receipt.gasUsed.toString());
      console.log("Effective gas price (wei):", gasPrice.toString());
      console.log("Transakcijos mokestis (ETH):", ethers.formatEther(fee));
      console.log("=============================================");
    }

    setText(elements.txTitle, "Transakcija patvirtinta");
    setText(elements.txText, "Atnaujinami poliso duomenys...");

    await updatePolicyCount();
    await updateWalletBalance();
    await updateTransactionHistory();
    await updateAccountRoles();

    if (currentPolicyId !== null) {
      await loadPolicy(currentPolicyId);
    }

    showMessage(
      "Transakcija sėkmingai patvirtinta. Duomenys atnaujinti.",
      "success",
    );
    return true;
  } catch (error) {
    handleError(error);
    return false;
  } finally {
    transactionPending = false;
    hideTransaction();
    updateActionVisibility();
  }
}

async function createPolicy(event) {
  event.preventDefault();

  try {
    if (!isConnected() || !authorizedInsurer) {
      throw new Error("Pirmiausia prisijunkite prie tinkamo tinklo.");
    }

    const account = await signer.getAddress();

    if (account.toLowerCase() !== authorizedInsurer.toLowerCase()) {
      throw new Error("Polisą gali sukurti tik įgaliotas draudikas.");
    }

    const client = elements.newClient.value.trim();
    const assessor = elements.newAssessor.value.trim();
    const carInfo = elements.newCar.value.trim();
    const premium = elements.newPremium.value.trim();
    const reserve = elements.newReserve.value.trim();

    if (!ethers.isAddress(client)) {
      throw new Error("Neteisingas kliento Ethereum adresas.");
    }

    if (!ethers.isAddress(assessor)) {
      throw new Error("Neteisingas vertintojo Ethereum adresas.");
    }

    if (
      client.toLowerCase() === account.toLowerCase() ||
      assessor.toLowerCase() === account.toLowerCase() ||
      client.toLowerCase() === assessor.toLowerCase()
    ) {
      throw new Error("Draudiko, kliento ir vertintojo adresai turi skirtis.");
    }

    if (!carInfo || !premium || !reserve) {
      throw new Error("Užpildykite visus poliso laukus.");
    }

    const premiumWei = ethers.parseEther(premium);
    const reserveWei = ethers.parseEther(reserve);

    if (premiumWei <= 0n) {
      throw new Error("Draudimo įmoka turi būti didesnė už nulį.");
    }

    if (reserveWei <= premiumWei) {
      throw new Error("Draudimo rezervas turi būti didesnis už įmoką.");
    }

    const success = await executeTransaction("Kuriamas draudimo polisas", () =>
      contract.createPolicy(client, assessor, carInfo, premiumWei, {
        value: reserveWei,
      }),
    );

    if (success) {
      elements.createForm.reset();
      await loadLatestPolicy();
    }
  } catch (error) {
    handleError(error);
  }
}

async function buyPolicy() {
  try {
    if (!currentPolicy || currentPolicyId === null) {
      throw new Error("Pirmiausia pasirinkite polisą.");
    }

    const id = currentPolicyId;
    const premium = currentPolicy.premium;

    await executeTransaction("Įsigyjamas draudimo polisas", () =>
      contract.buyPolicy(id, { value: premium }),
    );
  } catch (error) {
    handleError(error);
  }
}

async function submitClaim(event) {
  event.preventDefault();

  try {
    if (!currentPolicy || currentPolicyId === null) {
      throw new Error("Pirmiausia pasirinkite polisą.");
    }

    const amount = elements.claimValue.value.trim();
    const reason = elements.claimReasonInput.value.trim();

    if (!amount || !reason) {
      throw new Error("Užpildykite visus žalos prašymo laukus.");
    }

    const amountWei = ethers.parseEther(amount);

    if (amountWei <= 0n) {
      throw new Error("Žalos suma turi būti didesnė už nulį.");
    }

    if (amountWei > currentPolicy.maxCoverage) {
      throw new Error(
        "Žalos suma negali viršyti maksimalios draudimo apsaugos.",
      );
    }

    const success = await executeTransaction("Pateikiamas žalos prašymas", () =>
      contract.submitClaim(currentPolicyId, amountWei, reason),
    );

    if (success) elements.claimForm.reset();
  } catch (error) {
    handleError(error);
  }
}

async function confirmPolicyAction(title, question, method) {
  try {
    if (currentPolicyId === null) {
      throw new Error("Pirmiausia pasirinkite polisą.");
    }

    if (!confirm(question)) return;

    const id = currentPolicyId;

    await executeTransaction(title, () => contract[method](id));
  } catch (error) {
    handleError(error);
  }
}

function approveClaim() {
  return confirmPolicyAction(
    "Patvirtinama žala",
    "Ar tikrai norite patvirtinti šį žalos prašymą?",
    "approveClaim",
  );
}

function rejectClaim() {
  return confirmPolicyAction(
    "Atmetamas žalos prašymas",
    "Ar tikrai norite atmesti šį žalos prašymą?",
    "rejectClaim",
  );
}

function cancelByInsurer() {
  return confirmPolicyAction(
    "Draudikas atšaukia polisą",
    "Ar tikrai norite atšaukti šį polisą kaip draudikas?",
    "cancelByInsurer",
  );
}

function cancelByClient() {
  return confirmPolicyAction(
    "Klientas atšaukia polisą",
    "Ar tikrai norite atšaukti aktyvų polisą? Grąžinimo sąlygos nustatytos sutartyje.",
    "cancelByClient",
  );
}

function formatHistoryETH(value) {
  return `${Number(ethers.formatEther(value)).toFixed(4)} ETH`;
}

function getEventDescription(event) {
  const a = event.args;
  const id = a[0].toString();

  const descriptions = {
    PolicyCreated: () =>
      `Sukurtas polisas #${id}. Įmoka: ${formatHistoryETH(
        a[4],
      )}. Draudimo rezervas: ${formatHistoryETH(a[5])}.`,
    PolicyBought: () => `Įsigytas polisas #${id}.`,
    ClaimSubmitted: () =>
      `Pateiktas žalos prašymas polisui #${id}. Suma: ${formatHistoryETH(
        a[1],
      )}. Priežastis: ${a[2]}`,
    ClaimApproved: () =>
      `Patvirtinta žala polisui #${id}. Klientui: ${formatHistoryETH(
        a[1],
      )}. Draudikui: ${formatHistoryETH(a[2])}.`,
    ClaimRejected: () =>
      `Atmestas žalos prašymas polisui #${id}. Draudikui grąžinta: ${formatHistoryETH(
        a[1],
      )}.`,
    PolicyCancelledByInsurer: () =>
      `Draudikas atšaukė polisą #${id}. Draudikui grąžinta: ${formatHistoryETH(
        a[1],
      )}.`,
    PolicyCancelledByClient: () =>
      `Klientas atšaukė polisą #${id}. Klientui grąžinta: ${formatHistoryETH(
        a[1],
      )}. Draudikui: ${formatHistoryETH(a[2])}.`,
  };

  return (
    descriptions[event.name]?.() || `Poliso #${id} veiksmas: ${event.name}`
  );
}

async function updateTransactionHistory() {
  const box = elements.transactionHistory;
  if (!box) return;

  if (!contract || !correctNetwork) {
    box.textContent = "Prisijunkite prie tinkamo tinklo.";
    return;
  }

  try {
    box.textContent = "Kraunama veiksmų istorija...";

    const names = [
      "PolicyCreated",
      "PolicyBought",
      "ClaimSubmitted",
      "ClaimApproved",
      "ClaimRejected",
      "PolicyCancelledByInsurer",
      "PolicyCancelledByClient",
    ];

    const events = [];

    for (const name of names) {
      const found = await contract.queryFilter(
        contract.filters[name](),
        0,
        "latest",
      );

      for (const event of found) {
        events.push({
          name,
          args: event.args,
          blockNumber: event.blockNumber,
          transactionHash: event.transactionHash,
        });
      }
    }

    events.sort((a, b) => b.blockNumber - a.blockNumber);
    box.replaceChildren();

    if (!events.length) {
      box.textContent = "Kol kas veiksmų nėra.";
      return;
    }

    for (const event of events) {
      const item = document.createElement("div");
      item.className = "history-item";

      const description = document.createElement("p");
      description.textContent = getEventDescription(event);

      const block = document.createElement("small");
      block.textContent = `Blokas: ${event.blockNumber}`;

      const hash = document.createElement("small");
      hash.textContent = `Transakcija: ${shortenAddress(
        event.transactionHash,
      )}`;

      item.append(description, block, hash);
      box.appendChild(item);
    }
  } catch (error) {
    console.error("Veiksmų istorijos klaida:", error);
    box.textContent = "Nepavyko įkelti veiksmų istorijos.";
  }
}

async function handleAccountsChanged(accounts) {
  if (!accounts?.length) {
    connectionVersion++;
    currentAccount = null;
    provider = null;
    signer = null;
    contract = null;
    authorizedInsurer = null;
    correctNetwork = false;
    currentPolicy = null;
    currentPolicyId = null;
    currentAccountRoles = [];

    setText(elements.accountValue, "Neprijungta");
    setText(elements.connectionStatus, "Neprisijungta");
    setText(elements.networkValue, "Neprisijungta");
    setText(elements.networkBadge, "Tinklas nepatikrintas");
    setText(elements.roleValue, "Neprijungta");
    setText(elements.policyCount, "—");
    setText(elements.walletBalance, "— ETH");

    if (elements.connectBtn) {
      elements.connectBtn.textContent = "Prisijungti prie MetaMask";
    }

    clearPolicy();

    if (elements.transactionHistory) {
      elements.transactionHistory.textContent = "Prisijunkite prie piniginės.";
    }

    showMessage("MetaMask paskyra atjungta. Prisijunkite iš naujo.", "warning");
    return;
  }

  const newAccount = ethers.getAddress(accounts[0]);

  if (
    !currentAccount ||
    newAccount.toLowerCase() !== currentAccount.toLowerCase()
  ) {
    currentPolicy = null;
    currentPolicyId = null;
    currentAccountRoles = [];

    await initializeConnection(newAccount);

    showMessage(
      `Paskyra pakeista į ${shortenAddress(newAccount)}. Vaidmenys atnaujinti.`,
      "info",
    );
  }
}

async function handleChainChanged() {
  try {
    const accounts = await window.ethereum.request({
      method: "eth_accounts",
    });

    if (accounts?.length) {
      await initializeConnection(accounts[0]);
    } else {
      await handleAccountsChanged([]);
    }
  } catch (error) {
    handleError(error);
  }
}

async function checkCurrentNetwork() {
  if (!window.ethereum || networkCheckInProgress) return;

  networkCheckInProgress = true;

  try {
    const hex = await window.ethereum.request({
      method: "eth_chainId",
    });

    const chainId = BigInt(hex).toString();

    if (chainId !== expectedChainId && correctNetwork) {
      resetContractConnection();

      setText(elements.connectionStatus, "Netinkamas tinklas");
      setText(elements.networkValue, getNetworkName(chainId));
      setText(elements.policyCount, "—");
      setText(elements.walletBalance, "— ETH");

      updateNetworkBadge(chainId);
      await updateTransactionHistory();

      showMessage(
        `Netinkamas tinklas: ${getNetworkName(
          chainId,
        )}. Pasirinkite Hardhat Local (31337).`,
        "warning",
      );
    } else if (chainId === expectedChainId && !contract) {
      const accounts = await window.ethereum.request({
        method: "eth_accounts",
      });

      if (accounts?.length) await initializeConnection(accounts[0]);
    }
  } catch (error) {
    console.error("Tinklo tikrinimo klaida:", error);
  } finally {
    networkCheckInProgress = false;
  }
}

function handleError(error) {
  console.error("DApp klaida:", error);

  const code = error?.code;
  const text = [
    error?.reason,
    error?.shortMessage,
    error?.info?.error?.message,
    error?.error?.message,
    error?.data?.message,
    error?.cause?.message,
    error?.message,
  ]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();

  let message = "Įvyko netikėta klaida. Patikrinkite naršyklės konsolę.";

  if (
    code === 4001 ||
    code === "ACTION_REJECTED" ||
    text.includes("user rejected") ||
    text.includes("rejected the request")
  ) {
    message = "Veiksmas atšauktas MetaMask piniginėje.";
  } else if (
    code === "INSUFFICIENT_FUNDS" ||
    text.includes("insufficient funds")
  ) {
    message = "Nepakanka ETH transakcijai ir tinklo mokesčiui.";
  } else if (
    text.includes("nonce too high") ||
    text.includes("nonce too low")
  ) {
    message =
      "MetaMask nonce nesutampa su Hardhat tinklu. Patikrinkite tinklą ir atnaujinkite MetaMask paskyros transakcijų duomenis.";
  } else if (text.includes("only authorized insurer")) {
    message = "Šį veiksmą gali atlikti tik įgaliotas draudikas.";
  } else if (text.includes("only client")) {
    message = "Šį veiksmą gali atlikti tik poliso klientas.";
  } else if (text.includes("only assessor")) {
    message = "Šį veiksmą gali atlikti tik žalų vertintojas.";
  } else if (text.includes("only insurer")) {
    message = "Šį veiksmą gali atlikti tik poliso draudikas.";
  } else if (text.includes("policy does not exist")) {
    message = "Polisas su tokiu ID neegzistuoja.";
  } else if (text.includes("wrong state")) {
    message = "Veiksmas negalimas esant dabartinei poliso būsenai.";
  } else if (text.includes("wrong premium amount")) {
    message = "Sumokėta neteisinga draudimo įmokos suma.";
  } else if (text.includes("invalid claim amount")) {
    message = "Nurodyta netinkama žalos suma.";
  } else if (text.includes("eth transfer failed")) {
    message = "Nepavyko atlikti ETH pervedimo.";
  } else if (text.includes("reserve must exceed premium")) {
    message = "Draudimo rezervas turi būti didesnis už įmoką.";
  } else if (text.includes("execution reverted")) {
    message =
      "Išmanioji sutartis atmetė veiksmą. Patikrinkite vaidmenį, būseną ir įvestas sumas.";
  } else if (text.includes("missing revert data")) {
    message =
      "Sutartis nepateikė klaidos paaiškinimo. Patikrinkite adresą ir ABI.";
  } else if (text.includes("no matching fragment")) {
    message = "Funkcija nerasta ABI. Patikrinkite ABI ir Solidity sutartį.";
  } else if (text.includes("could not decode result data")) {
    message =
      "Nepavyko perskaityti sutarties atsakymo. Patikrinkite adresą ir ABI.";
  } else if (text.includes("could not coalesce error")) {
    message =
      "MetaMask arba RPC pateikė bendrinę klaidą. Išsami informacija konsolėje.";
  } else if (error?.shortMessage || error?.reason) {
    message = error.shortMessage || error.reason;
  }

  showMessage(message, "error");
}

async function testEthCall() {
  try {
    if (!provider || !correctNetwork) {
      throw new Error("Pirmiausia prisijunkite prie Hardhat Local tinklo.");
    }

    const readContract = new ethers.Contract(
      contractAddress,
      contractABI,
      provider,
    );

    const data = readContract.interface.encodeFunctionData("policyCount", []);
    const result = await provider.call({ to: contractAddress, data });

    const decoded = readContract.interface.decodeFunctionResult(
      "policyCount",
      result,
    );

    console.log("eth_call – polisų skaičius:", decoded[0].toString());
    return decoded[0];
  } catch (error) {
    console.error("eth_call klaida:", error);
    showMessage("Nepavyko atlikti eth_call. Patikrinkite tinklą ir sutartį.");
    return null;
  }
}

function registerEventListeners() {
  elements.connectBtn?.addEventListener("click", connectWallet);

  elements.loadPolicyBtn?.addEventListener("click", () => {
    const id = elements.policyId?.value.trim();

    if (!id || !/^[1-9]\d*$/.test(id)) {
      showMessage("Įveskite teisingą poliso ID.");
      return;
    }

    loadPolicy(id);
  });

  elements.latestBtn?.addEventListener("click", loadLatestPolicy);
  elements.createForm?.addEventListener("submit", createPolicy);
  elements.buyBtn?.addEventListener("click", buyPolicy);
  elements.claimForm?.addEventListener("submit", submitClaim);
  elements.approveBtn?.addEventListener("click", approveClaim);
  elements.rejectBtn?.addEventListener("click", rejectClaim);
  elements.cancelInsurerBtn?.addEventListener("click", cancelByInsurer);
  elements.cancelClientBtn?.addEventListener("click", cancelByClient);
  elements.closeMessageBtn?.addEventListener("click", hideMessage);
}

function registerWalletListeners() {
  if (!window.ethereum) return;

  window.ethereum.on("accountsChanged", handleAccountsChanged);
  window.ethereum.on("chainChanged", handleChainChanged);
}

async function initializeApp() {
  registerEventListeners();

  setText(
    elements.contractValue,
    isContractAddressConfigured()
      ? shortenAddress(contractAddress)
      : "Nesukonfigūruota",
  );

  setText(elements.accountValue, "Neprijungta");
  setText(elements.networkValue, "Neprijungta");
  setText(elements.roleValue, "Neprijungta");
  setText(elements.policyCount, "—");
  setText(elements.walletBalance, "— ETH");

  clearPolicy();

  if (!window.ethereum) {
    setText(elements.connectionStatus, "MetaMask nerasta");
    showMessage(
      "MetaMask nerasta. Įdiekite piniginę ir atnaujinkite puslapį.",
      "warning",
    );
    return;
  }

  registerWalletListeners();

  try {
    const accounts = await window.ethereum.request({
      method: "eth_accounts",
    });

    if (accounts?.length) {
      await initializeConnection(accounts[0]);
    } else {
      setText(elements.connectionStatus, "Laukiama prisijungimo");
    }
  } catch (error) {
    console.error("Pradinio prisijungimo klaida:", error);
    handleError(error);
  }
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", initializeApp, { once: true });
} else {
  initializeApp();
}
