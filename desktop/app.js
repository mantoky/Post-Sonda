const STORAGE_KEY = "vale_om_reports_v1";
const MODEL_KEY = "vale_om_models_v1";
const DELETE_PASSWORD_HASH = "c2bdd425d841f976ca4ef7a4613f5259dd0d65e7f28f09554df377f1c573465a";

const $ = (selector) => document.querySelector(selector);
const $$ = (selector) => Array.from(document.querySelectorAll(selector));
const cloneData = (value) => (window.structuredClone ? window.structuredClone(value) : JSON.parse(JSON.stringify(value)));
const makeId = () => (window.crypto?.randomUUID ? window.crypto.randomUUID() : `id-${Date.now()}-${Math.random().toString(16).slice(2)}`);

const seedModels = window.MAINTENANCE_SEED.models;
let models = loadModels();
let reports = loadReports();
let selectedModelId = models[0]?.id;
let editingModelId = selectedModelId;
let currentReport = createEmptyReport(models[0]);
let cameraStream = null;
let activeCameraTaskId = null;
let activeCameraFallbackInput = null;
let cloudSaveTimer = null;

const fields = {
  templateSelect: $("#templateSelect"),
  zabbixLocal: $("#zabbixLocal"),
  operationPlace: $("#operationPlace"),
  maintenanceOrder: $("#maintenanceOrder"),
  reportDate: $("#reportDate"),
  reportTime: $("#reportTime"),
  clientCompany: $("#clientCompany"),
  contractorCompany: $("#contractorCompany")
};

init();

function init() {
  setDefaultDateTime();
  bindNavigation();
  bindForm();
  bindActions();
  renderTemplateOptions();
  applyModel(models[0]?.id, true);
  renderModels();
  renderArchive();
  updateStats();
  $("#sourceFilesText").textContent = `${window.MAINTENANCE_SEED.models.reduce((acc, model) => acc + model.orders.length, 0)} arquivos/ordens processados de ${window.MAINTENANCE_SEED.sourceFolder}`;
  initCloudSync();
}

function loadModels() {
  const saved = localStorage.getItem(MODEL_KEY);
  return saved ? JSON.parse(saved) : cloneData(seedModels);
}

function saveModels() {
  localStorage.setItem(MODEL_KEY, JSON.stringify(models));
  $("#storageStatus").textContent = "Modelos salvos localmente";
  queueCloudSave();
}

function loadReports() {
  const saved = localStorage.getItem(STORAGE_KEY);
  return saved ? JSON.parse(saved) : [];
}

function saveReports() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(reports));
  $("#storageStatus").textContent = "Relatórios salvos localmente";
  queueCloudSave();
}

function createEmptyReport(model) {
  return {
    id: makeId(),
    createdAt: new Date().toISOString(),
    modelId: model?.id || "",
    modelTitle: model?.title || "",
    order: null,
    meta: {
      zabbixLocal: "",
      operationPlace: "",
      maintenanceOrder: "",
      reportDate: "",
      reportTime: "",
      clientCompany: "Vale",
      contractorCompany: "Sonda"
    },
    tasks: (model?.tasks || []).map((title, index) => ({
      id: makeId(),
      title,
      index: index + 1,
      photos: []
    }))
  };
}

function setDefaultDateTime() {
  const now = new Date();
  fields.reportDate.value = now.toISOString().slice(0, 10);
  fields.reportTime.value = now.toTimeString().slice(0, 5);
}

function bindNavigation() {
  $$(".nav-btn").forEach((button) => {
    button.addEventListener("click", () => {
      $$(".nav-btn").forEach((item) => item.classList.remove("active"));
      $$(".view").forEach((item) => item.classList.remove("active"));
      button.classList.add("active");
      $(`#view-${button.dataset.view}`).classList.add("active");
    });
  });
}

function bindForm() {
  fields.templateSelect.addEventListener("change", (event) => applyModel(event.target.value, true));

  Object.values(fields).forEach((field) => {
    if (field.tagName !== "SELECT") {
      field.addEventListener("input", syncMetaFromFields);
    }
  });
}

function bindActions() {
  $("#newReportBtn").addEventListener("click", () => applyModel(selectedModelId, true));
  $("#saveReportBtn").addEventListener("click", persistCurrentReport);
  $("#saveAsModelBtn").addEventListener("click", saveCurrentReportAsModel);
  $("#addTaskBtn").addEventListener("click", addManualTask);
  $("#importModelBtn").addEventListener("click", () => $("#importModelInput").click());
  $("#importModelInput").addEventListener("change", handleImportModelFile);
  $("#createModelBtn").addEventListener("click", createModel);
  $("#saveModelBtn").addEventListener("click", saveEditedModel);
  $("#deleteModelBtn").addEventListener("click", deleteEditedModel);
  $("#exportReportBtn").addEventListener("click", exportCurrentReport);
  $("#downloadDocBtn").addEventListener("click", downloadDocReport);
  $("#printReportBtn").addEventListener("click", openPrintableSummary);
  $("#closeCameraBtn").addEventListener("click", closeCameraModal);
  $("#capturePhotoBtn").addEventListener("click", captureCameraPhoto);
  $("#cameraFallbackBtn").addEventListener("click", triggerCameraFallback);
}

function renderTemplateOptions() {
  fields.templateSelect.innerHTML = models
    .map((model) => `<option value="${model.id}">${escapeHtml(model.title)}</option>`)
    .join("");
}

function applyModel(modelId, resetPhotos = false) {
  const model = models.find((item) => item.id === modelId) || models[0];
  if (!model) return;

  selectedModelId = model.id;
  fields.templateSelect.value = model.id;

  currentReport = createEmptyReport(model);
  if (!resetPhotos) {
    currentReport.tasks = model.tasks.map((title, index) => ({
      id: makeId(),
      title,
      index: index + 1,
      photos: []
    }));
  }

  setDefaultDateTime();
  fields.zabbixLocal.value = currentReport.meta.zabbixLocal;
  fields.operationPlace.value = currentReport.meta.operationPlace;
  fields.maintenanceOrder.value = currentReport.meta.maintenanceOrder;
  fields.clientCompany.value = currentReport.meta.clientCompany;
  fields.contractorCompany.value = currentReport.meta.contractorCompany;
  currentReport.meta.reportDate = fields.reportDate.value;
  currentReport.meta.reportTime = fields.reportTime.value;
  renderTasks();
  updateStats();
}

function getSelectedModel() {
  return models.find((model) => model.id === selectedModelId) || models[0];
}

function syncMetaFromFields() {
  currentReport.meta = {
    zabbixLocal: fields.zabbixLocal.value.trim(),
    operationPlace: fields.operationPlace.value.trim(),
    maintenanceOrder: fields.maintenanceOrder.value.trim(),
    reportDate: fields.reportDate.value,
    reportTime: fields.reportTime.value,
    clientCompany: fields.clientCompany.value.trim(),
    contractorCompany: fields.contractorCompany.value.trim()
  };
  updateStats();
}

function renderTasks() {
  const list = $("#tasksList");
  list.innerHTML = "";
  currentReport.tasks.forEach((task) => {
    const node = $("#taskTemplate").content.firstElementChild.cloneNode(true);
    node.dataset.taskId = task.id;
    node.querySelector(".task-index").textContent = String(task.index).padStart(2, "0");
    node.querySelector(".task-title").textContent = task.title;
    const cameraFallbackInput = node.querySelector(".photo-camera-input");
    node.querySelector(".camera-button").addEventListener("click", () => openTaskCamera(task.id, task.title, cameraFallbackInput));
    cameraFallbackInput.addEventListener("change", (event) => handleFilePhoto(task.id, event));
    node.querySelector(".photo-media-input").addEventListener("change", (event) => handleFilePhoto(task.id, event));
    const photoGrid = node.querySelector(".photo-grid");
    task.photos.forEach((photo) => photoGrid.appendChild(renderPhoto(task.id, photo)));
    list.appendChild(node);
  });
}

function renderPhoto(taskId, photo) {
  const node = $("#photoTemplate").content.firstElementChild.cloneNode(true);
  const image = node.querySelector("img");
  image.src = photo.dataUrl;
  image.style.transform = `rotate(${photo.rotation || 0}deg)`;
  node.querySelector(".photo-note").value = photo.note || "";
  node.querySelector(".ok-check").checked = photo.status === "ok";
  node.querySelector(".nok-check").checked = photo.status === "nok";

  node.querySelector(".rotate-left").addEventListener("click", () => rotatePhoto(taskId, photo.id, -90));
  node.querySelector(".rotate-right").addEventListener("click", () => rotatePhoto(taskId, photo.id, 90));
  node.querySelector(".remove-photo").addEventListener("click", async () => {
    if (await confirmDeletePermission("remover esta foto")) removePhoto(taskId, photo.id);
  });
  node.querySelector(".photo-note").addEventListener("input", (event) => updatePhoto(taskId, photo.id, { note: event.target.value }));
  node.querySelector(".ok-check").addEventListener("change", (event) => updatePhotoStatus(taskId, photo.id, event.target.checked ? "ok" : ""));
  node.querySelector(".nok-check").addEventListener("change", (event) => updatePhotoStatus(taskId, photo.id, event.target.checked ? "nok" : ""));
  return node;
}

function handleFilePhoto(taskId, event) {
  const file = event.target.files?.[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => addPhoto(taskId, reader.result);
  reader.readAsDataURL(file);
  event.target.value = "";
}

function addPhoto(taskId, dataUrl) {
  const task = currentReport.tasks.find((item) => item.id === taskId);
  if (!task) return;
  task.photos.push({
    id: makeId(),
    dataUrl,
    rotation: 0,
    note: "",
    status: ""
  });
  renderTasks();
  updateStats();
}

function rotatePhoto(taskId, photoId, delta) {
  const photo = findPhoto(taskId, photoId);
  if (!photo) return;
  photo.rotation = ((photo.rotation || 0) + delta + 360) % 360;
  renderTasks();
}

function removePhoto(taskId, photoId) {
  const task = currentReport.tasks.find((item) => item.id === taskId);
  if (!task) return;
  task.photos = task.photos.filter((photo) => photo.id !== photoId);
  renderTasks();
  updateStats();
}

function updatePhoto(taskId, photoId, patch) {
  const photo = findPhoto(taskId, photoId);
  if (photo) Object.assign(photo, patch);
}

function updatePhotoStatus(taskId, photoId, status) {
  updatePhoto(taskId, photoId, { status });
  renderTasks();
}

function findPhoto(taskId, photoId) {
  return currentReport.tasks.find((item) => item.id === taskId)?.photos.find((photo) => photo.id === photoId);
}

async function openTaskCamera(taskId, taskTitle, fallbackInput) {
  activeCameraTaskId = taskId;
  activeCameraFallbackInput = fallbackInput;
  $("#cameraTaskTitle").textContent = taskTitle;

  if (!navigator.mediaDevices?.getUserMedia) {
    triggerCameraFallback();
    return;
  }

  try {
    stopCamera();
    cameraStream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: { ideal: "environment" } },
      audio: false
    });
    $("#cameraVideo").srcObject = cameraStream;
    $("#cameraModal").classList.add("open");
    $("#cameraModal").setAttribute("aria-hidden", "false");
  } catch (error) {
    triggerCameraFallback();
  }
}

function captureCameraPhoto() {
  const video = $("#cameraVideo");
  if (!activeCameraTaskId || !video.videoWidth) {
    alert("Ative a câmera antes de capturar.");
    return;
  }

  const canvas = $("#cameraCanvas");
  canvas.width = video.videoWidth;
  canvas.height = video.videoHeight;
  canvas.getContext("2d").drawImage(video, 0, 0, canvas.width, canvas.height);
  addPhoto(activeCameraTaskId, canvas.toDataURL("image/jpeg", 0.86));
  closeCameraModal();
}

function triggerCameraFallback() {
  closeCameraModal(false);
  if (activeCameraFallbackInput) activeCameraFallbackInput.click();
}

function closeCameraModal(clearActive = true) {
  stopCamera();
  $("#cameraModal").classList.remove("open");
  $("#cameraModal").setAttribute("aria-hidden", "true");
  if (clearActive) {
    activeCameraTaskId = null;
    activeCameraFallbackInput = null;
  }
}

function stopCamera() {
  if (!cameraStream) return;
  cameraStream.getTracks().forEach((track) => track.stop());
  cameraStream = null;
  $("#cameraVideo").srcObject = null;
}

function addManualTask() {
  const title = prompt("Digite o nome da nova tarefa:");
  if (!title || !title.trim()) return;
  currentReport.tasks.push({
    id: makeId(),
    title: title.trim().toUpperCase(),
    index: currentReport.tasks.length + 1,
    photos: []
  });
  renderTasks();
  updateStats();
}

function persistCurrentReport() {
  syncMetaFromFields();
  const index = reports.findIndex((report) => report.id === currentReport.id);
  if (index >= 0) reports[index] = cloneData(currentReport);
  else reports.unshift(cloneData(currentReport));
  saveReports();
  renderArchive();
  alert("Relatório salvo no banco local deste navegador.");
}

function saveCurrentReportAsModel() {
  const title = `${currentReport.modelTitle} - modelo ${new Date().toLocaleDateString("pt-BR")}`;
  const model = {
    id: makeId(),
    title,
    activity: "Modelo copiado de relatório",
    orders: currentReport.order ? [currentReport.order] : [],
    tasks: currentReport.tasks.map((task) => task.title)
  };
  models.push(model);
  saveModels();
  renderTemplateOptions();
  renderModels();
  alert("Modelo salvo sem fotos, textos das fotos ou conformidades.");
}

function handleImportModelFile(event) {
  const file = event.target.files?.[0];
  if (!file) return;

  const reader = new FileReader();
  reader.onload = () => {
    try {
      const importedModels = parseImportedModels(String(reader.result || ""), file.name);
      if (!importedModels.length) throw new Error("Nenhum modelo válido encontrado.");
      models.push(...importedModels);
      editingModelId = importedModels[0].id;
      saveModels();
      renderTemplateOptions();
      renderModels();
      $("#storageStatus").textContent = `${importedModels.length} modelo(s) importado(s)`;
      alert(`${importedModels.length} modelo(s) importado(s) com sucesso.`);
    } catch (error) {
      alert(`Não foi possível importar: ${error.message}`);
    } finally {
      event.target.value = "";
    }
  };
  reader.readAsText(file, "utf-8");
}

function parseImportedModels(content, fileName) {
  const extension = fileName.split(".").pop().toLowerCase();
  const parsed = extension === "json" ? parseJsonModels(content) : parseTxtModels(content);
  return parsed.map(normalizeImportedModel).filter(Boolean);
}

function parseJsonModels(content) {
  const data = JSON.parse(content);
  if (Array.isArray(data)) return data;
  if (Array.isArray(data.models)) return data.models;
  return [data];
}

function parseTxtModels(content) {
  return content
    .replace(/\r/g, "")
    .split(/\n---+\n/g)
    .map((block) => block.trim())
    .filter(Boolean)
    .map(parseTxtModelBlock);
}

function parseTxtModelBlock(block) {
  const model = { title: "", activity: "", orders: [], tasks: [] };
  let currentSection = "";

  block.split("\n").forEach((rawLine) => {
    const line = rawLine.trim();
    if (!line) return;

    const field = line.match(/^([A-Za-zÀ-ÿ ]+):\s*(.*)$/);
    if (field) {
      const key = normalizeKey(field[1]);
      const value = field[2].trim();
      if (key === "modelo" || key === "titulo") model.title = value;
      else if (key === "atividade") model.activity = value;
      else if (key === "om") model.orders.push({ om: value, tag: "", local: "", file: "" });
      else if (key === "tag") ensureLastOrder(model).tag = value;
      else if (key === "local zabbix" || key === "local") ensureLastOrder(model).local = value;
      else if (key === "arquivo") ensureLastOrder(model).file = value;
      else if (key === "tarefas") currentSection = "tasks";
      return;
    }

    if (currentSection === "tasks") {
      model.tasks.push(line.replace(/^[-*]\s*/, "").trim());
    }
  });

  return model;
}

function normalizeImportedModel(rawModel) {
  const rawTasks = rawModel.tasks || rawModel.tarefas || rawModel.lista_tarefas || "";
  const tasks = Array.isArray(rawTasks)
    ? rawTasks
    : String(rawTasks)
      .split(/\r?\n/)
      .map((task) => task.trim())
      .filter(Boolean);

  const title = rawModel.title || rawModel.titulo || rawModel.modelo;
  if (!title || !tasks.length) return null;

  return {
    id: makeId(),
    title: String(title).trim(),
    activity: String(rawModel.activity || rawModel.atividade || "Modelo importado").trim(),
    orders: Array.isArray(rawModel.orders || rawModel.ordens) ? (rawModel.orders || rawModel.ordens).map(normalizeImportedOrder) : [],
    tasks: tasks.map((task) => String(task).trim()).filter(Boolean)
  };
}

function normalizeImportedOrder(order) {
  return {
    om: String(order.om || "").trim(),
    tag: String(order.tag || "").trim(),
    local: String(order.local || order.local_zabbix || "").trim(),
    file: String(order.file || order.arquivo || "").trim()
  };
}

function ensureLastOrder(model) {
  if (!model.orders.length) model.orders.push({ om: "", tag: "", local: "", file: "" });
  return model.orders[model.orders.length - 1];
}

function normalizeKey(value) {
  return value.trim().toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}

function renderModels() {
  const list = $("#modelList");
  list.innerHTML = "";
  models.forEach((model) => {
    const button = document.createElement("button");
    button.className = `model-row ${model.id === editingModelId ? "active" : ""}`;
    button.innerHTML = `<strong>${escapeHtml(model.title)}</strong><span>${model.tasks.length} tarefas - ${model.orders.length || 0} referência(s) dos PDFs</span>`;
    button.addEventListener("click", () => selectModelForEdit(model.id));
    list.appendChild(button);
  });
  selectModelForEdit(editingModelId || models[0]?.id, false);
}

function selectModelForEdit(modelId, rerender = true) {
  editingModelId = modelId;
  const model = models.find((item) => item.id === modelId);
  if (!model) return;
  $("#modelTitleInput").value = model.title;
  $("#modelTasksInput").value = model.tasks.join("\n");
  if (rerender) renderModels();
}

function createModel() {
  const model = {
    id: makeId(),
    title: "Novo modelo de relatório",
    activity: "Modelo manual",
    orders: [],
    tasks: ["NOVA TAREFA"]
  };
  models.push(model);
  editingModelId = model.id;
  saveModels();
  renderTemplateOptions();
  renderModels();
}

function saveEditedModel() {
  const model = models.find((item) => item.id === editingModelId);
  if (!model) return;
  model.title = $("#modelTitleInput").value.trim() || model.title;
  model.tasks = $("#modelTasksInput").value
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);
  saveModels();
  renderTemplateOptions();
  renderModels();
  if (model.id === selectedModelId) applyModel(model.id, true);
}

async function deleteEditedModel() {
  if (models.length === 1) {
    alert("Mantenha pelo menos um modelo cadastrado.");
    return;
  }
  if (!(await confirmDeletePermission("excluir este modelo"))) return;
  models = models.filter((item) => item.id !== editingModelId);
  editingModelId = models[0].id;
  selectedModelId = models[0].id;
  saveModels();
  renderTemplateOptions();
  applyModel(selectedModelId, true);
  renderModels();
}

function renderArchive() {
  const list = $("#archiveList");
  if (!reports.length) {
    list.innerHTML = '<div class="archive-card"><strong>Nenhum relatório salvo ainda.</strong><span>Salve o relatório atual para ele aparecer aqui.</span></div>';
    return;
  }
  list.innerHTML = "";
  reports.forEach((report) => {
    const card = document.createElement("article");
    card.className = "archive-card";
    const photos = report.tasks.reduce((sum, task) => sum + task.photos.length, 0);
    card.innerHTML = `
      <strong>${escapeHtml(report.modelTitle)} - OM ${escapeHtml(report.meta.maintenanceOrder || "-")}</strong>
      <span>${escapeHtml(report.meta.operationPlace || "Sem local")} - ${report.tasks.length} tarefas - ${photos} fotos</span>
      <div class="actions" style="margin-top: 10px">
        <button class="ghost" data-load="${report.id}">Abrir</button>
        <button class="ghost" data-model="${report.id}">Copiar como modelo</button>
        <button class="danger" data-delete="${report.id}">Excluir</button>
      </div>
    `;
    card.querySelector("[data-load]").addEventListener("click", () => loadReport(report.id));
    card.querySelector("[data-model]").addEventListener("click", () => {
      currentReport = cloneData(report);
      saveCurrentReportAsModel();
    });
    card.querySelector("[data-delete]").addEventListener("click", async () => {
      if (await confirmDeletePermission("excluir este relatório")) deleteReport(report.id);
    });
    list.appendChild(card);
  });
}

function loadReport(reportId) {
  const report = reports.find((item) => item.id === reportId);
  if (!report) return;
  currentReport = cloneData(report);
  selectedModelId = currentReport.modelId;
  fields.templateSelect.value = selectedModelId;
  currentReport.meta.zabbixLocal = currentReport.meta.zabbixLocal || "";
  fields.operationPlace.value = currentReport.meta.operationPlace;
  fields.zabbixLocal.value = currentReport.meta.zabbixLocal;
  fields.maintenanceOrder.value = currentReport.meta.maintenanceOrder;
  fields.reportDate.value = currentReport.meta.reportDate;
  fields.reportTime.value = currentReport.meta.reportTime;
  fields.clientCompany.value = currentReport.meta.clientCompany;
  fields.contractorCompany.value = currentReport.meta.contractorCompany;
  renderTasks();
  updateStats();
}

function deleteReport(reportId) {
  reports = reports.filter((report) => report.id !== reportId);
  saveReports();
  renderArchive();
}

async function confirmDeletePermission(actionText) {
  const password = prompt(`Digite a senha administrativa para ${actionText}:`);
  if (!password) return false;
  const hash = await sha256(password);
  const allowed = hash === DELETE_PASSWORD_HASH;
  if (!allowed) alert("Senha inválida. Exclusão cancelada.");
  return allowed;
}

async function sha256(value) {
  if (!window.crypto?.subtle) {
    alert("Este navegador não suporta validação segura de senha.");
    return "";
  }
  const bytes = new TextEncoder().encode(value);
  const buffer = await window.crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(buffer)).map((item) => item.toString(16).padStart(2, "0")).join("");
}

async function initCloudSync() {
  if (!window.PostSondaCloud) return;
  try {
    $("#storageStatus").textContent = "Conectando Firebase...";
    await window.PostSondaCloud.ready;
    const snapshot = await window.PostSondaCloud.loadSnapshot();
    const hasLocalModels = Boolean(localStorage.getItem(MODEL_KEY));
    const hasLocalReports = Boolean(localStorage.getItem(STORAGE_KEY));

    if (!hasLocalModels && Array.isArray(snapshot?.models) && snapshot.models.length) {
      models = snapshot.models;
      localStorage.setItem(MODEL_KEY, JSON.stringify(models));
      renderTemplateOptions();
      renderModels();
      applyModel(models[0]?.id, true);
    }

    if (!hasLocalReports && Array.isArray(snapshot?.reports) && snapshot.reports.length) {
      reports = snapshot.reports;
      localStorage.setItem(STORAGE_KEY, JSON.stringify(reports));
      renderArchive();
    }

    $("#storageStatus").textContent = "Firebase conectado";
  } catch (error) {
    $("#storageStatus").textContent = "Modo local/offline";
  }
}

function queueCloudSave() {
  if (!window.PostSondaCloud) return;
  clearTimeout(cloudSaveTimer);
  cloudSaveTimer = setTimeout(async () => {
    try {
      await window.PostSondaCloud.ready;
      await window.PostSondaCloud.saveSnapshot({ models, reports });
      $("#storageStatus").textContent = "Sincronizado no Firebase";
    } catch (error) {
      $("#storageStatus").textContent = "Salvo localmente";
    }
  }, 650);
}

function exportCurrentReport() {
  syncMetaFromFields();
  const blob = new Blob([JSON.stringify(currentReport, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = `relatorio-om-${currentReport.meta.maintenanceOrder || "sem-om"}.json`;
  anchor.click();
  URL.revokeObjectURL(url);
}

function openPrintableSummary() {
  syncMetaFromFields();
  const html = buildReportDocumentHtml(true);
  const printWindow = window.open("", "_blank");
  printWindow.document.write(html);
  printWindow.document.close();
}

function downloadDocReport() {
  syncMetaFromFields();
  const html = buildReportDocumentHtml(false);
  const blob = new Blob(["\ufeff", html], { type: "application/msword;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = `relatorio-om-${currentReport.meta.maintenanceOrder || "sem-om"}.doc`;
  anchor.click();
  URL.revokeObjectURL(url);
}

function buildReportDocumentHtml(autoPrint) {
  const photoCount = currentReport.tasks.reduce((sum, task) => sum + task.photos.length, 0);
  const rows = currentReport.tasks.map((task) => {
    const photoRows = task.photos.map((photo, index) => {
      const status = photo.status === "ok" ? "Em conformidade" : photo.status === "nok" ? "Não conformidade" : "Sem marcação";
      return `
        <div class="photo-doc">
          <img src="${photo.dataUrl}" style="transform: rotate(${photo.rotation || 0}deg);" alt="Foto ${index + 1}">
          <p><strong>Foto ${index + 1}:</strong> ${escapeHtml(status)}</p>
          <p>${escapeHtml(photo.note || "Sem observação")}</p>
        </div>
      `;
    }).join("");
    return `
      <section>
        <h3>${task.index}. ${escapeHtml(task.title)}</h3>
        ${photoRows || "<p>Sem fotos registradas.</p>"}
      </section>
    `;
  }).join("");

  return `
    <!doctype html>
    <html>
      <head>
        <meta charset="utf-8">
        <title>Relatório OM ${escapeHtml(currentReport.meta.maintenanceOrder || "")}</title>
        <style>
          @page { margin: 18mm; }
          body { font-family: Arial, Helvetica, sans-serif; margin: 0; color: #17211c; }
          header { border-bottom: 5px solid #f6c343; padding-bottom: 14px; margin-bottom: 18px; }
          .brand { color: #007a3d; font-size: 28px; font-weight: 900; }
          h1 { margin: 6px 0 0; color: #007a3d; font-size: 24px; }
          h2 { margin: 0 0 10px; color: #17211c; font-size: 18px; }
          h3 { margin: 0 0 10px; color: #17211c; font-size: 15px; }
          .meta { width: 100%; border-collapse: collapse; margin: 12px 0 18px; }
          .meta td { border: 1px solid #dfe8e2; padding: 8px; vertical-align: top; }
          .meta strong { color: #66756d; display: block; font-size: 11px; text-transform: uppercase; }
          section { break-inside: avoid; border-top: 1px solid #dfe8e2; padding: 14px 0; }
          .photo-doc { break-inside: avoid; display: inline-block; width: 48%; margin: 0 1% 12px 0; vertical-align: top; }
          .photo-doc img { max-width: 100%; max-height: 310px; border: 1px solid #dfe8e2; }
          .photo-doc p { margin: 6px 0; font-size: 12px; line-height: 1.35; }
          .count { color: #66756d; font-size: 12px; margin-top: 8px; }
          @media print { button { display: none; } }
        </style>
      </head>
      <body>
        <header>
          <div class="brand">VALE</div>
          <h1>${escapeHtml(currentReport.modelTitle)}</h1>
          <div class="count">${currentReport.tasks.length} tarefas - ${photoCount} fotos registradas</div>
        </header>
        <table class="meta">
          <tr>
            <td><strong>Número da OM</strong>${escapeHtml(currentReport.meta.maintenanceOrder || "-")}</td>
            <td><strong>Data/Hora</strong>${escapeHtml(currentReport.meta.reportDate || "-")} ${escapeHtml(currentReport.meta.reportTime || "")}</td>
          </tr>
          <tr>
            <td><strong>Local Zabbix</strong>${escapeHtml(currentReport.meta.zabbixLocal || "-")}</td>
            <td><strong>Local de operação</strong>${escapeHtml(currentReport.meta.operationPlace || "-")}</td>
          </tr>
          <tr>
            <td><strong>Contratante</strong>${escapeHtml(currentReport.meta.clientCompany || "-")}</td>
            <td><strong>Contratada</strong>${escapeHtml(currentReport.meta.contractorCompany || "-")}</td>
          </tr>
        </table>
        ${rows}
        ${autoPrint ? "<script>window.onload = () => window.print();</script>" : ""}
      </body>
    </html>
  `;
}

function updateStats() {
  $("#currentModelName").textContent = currentReport.modelTitle || "-";
  $("#taskCount").textContent = currentReport.tasks.length;
  $("#photoCount").textContent = currentReport.tasks.reduce((sum, task) => sum + task.photos.length, 0);
}

function escapeHtml(value = "") {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}
