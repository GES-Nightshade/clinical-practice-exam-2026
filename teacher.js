(() => {
  "use strict";

  const config = window.__EXAM_SUPABASE__ || {};
  const sessionKey = "cpm_teacher_session_v1";
  const state = {
    session: null,
    records: [],
    filter: "",
    status: "all",
  };

  const elements = {
    loginView: document.querySelector("#login-view"),
    dashboardView: document.querySelector("#dashboard-view"),
    loginForm: document.querySelector("#login-form"),
    email: document.querySelector("#teacher-email"),
    password: document.querySelector("#teacher-password"),
    loginButton: document.querySelector("#login-button"),
    signupButton: document.querySelector("#signup-button"),
    loginMessage: document.querySelector("#login-message"),
    sessionBadge: document.querySelector("#session-badge"),
    lastUpdated: document.querySelector("#last-updated"),
    refreshButton: document.querySelector("#refresh-button"),
    exportButton: document.querySelector("#export-button"),
    logoutButton: document.querySelector("#logout-button"),
    searchInput: document.querySelector("#search-input"),
    statusFilter: document.querySelector("#status-filter"),
    resultsBody: document.querySelector("#results-body"),
    emptyState: document.querySelector("#empty-state"),
    gateStatusText: document.querySelector("#gate-status-text"),
    gateState: document.querySelector("#gate-state"),
    radiusInput: document.querySelector("#radius-input"),
    durationInput: document.querySelector("#duration-input"),
    openGateButton: document.querySelector("#open-gate-button"),
    closeGateButton: document.querySelector("#close-gate-button"),
    examQr: document.querySelector("#exam-qr"),
    studentLink: document.querySelector("#student-link"),
    examModeSelect: document.querySelector("#exam-mode-select"),
    manualStudentId: document.querySelector("#manual-student-id"),
    manualRetakeButton: document.querySelector("#manual-retake-button"),
    statCount: document.querySelector("#stat-count"),
    statAverage: document.querySelector("#stat-average"),
    statHighest: document.querySelector("#stat-highest"),
    statInvalidated: document.querySelector("#stat-invalidated"),
    toast: document.querySelector("#teacher-toast"),
  };

  init();

  async function init() {
    bindEvents();
    if (!configured()) {
      showLoginMessage("Supabase 尚未配置，请先填写 supabase-config.js。");
      elements.loginButton.disabled = true;
      return;
    }

    state.session = readSession();
    if (state.session?.access_token) {
      const valid = await ensureFreshSession();
      if (valid) {
        showDashboard();
        await loadRecords();
        return;
      }
    }
    showLogin();
  }

  function bindEvents() {
    elements.loginForm.addEventListener("submit", handleLogin);
    elements.signupButton.addEventListener("click", handleSignup);
    elements.refreshButton.addEventListener("click", loadRecords);
    elements.exportButton.addEventListener("click", exportCsv);
    elements.logoutButton.addEventListener("click", logout);
    elements.openGateButton.addEventListener("click", openExamGate);
    elements.closeGateButton.addEventListener("click", closeExamGate);
    elements.examModeSelect.addEventListener("change", renderQrCode);
    elements.manualRetakeButton.addEventListener("click", () => {
      const studentId = elements.manualStudentId.value.trim();
      if (!studentId) {
        showToast("请先输入学生学号");
        return;
      }
      elements.manualRetakeButton.disabled = true;
      allowStudentRetake(studentId)
        .catch((error) => showToast(`授权失败：${error.message}`))
        .finally(() => {
          elements.manualRetakeButton.disabled = false;
        });
    });
    elements.searchInput.addEventListener("input", () => {
      state.filter = elements.searchInput.value.trim().toLowerCase();
      renderTable();
    });
    elements.statusFilter.addEventListener("change", () => {
      state.status = elements.statusFilter.value;
      renderTable();
    });
  }

  function configured() {
    return Boolean(config.url && config.anonKey);
  }

  async function handleLogin(event) {
    event.preventDefault();
    showLoginMessage("");
    elements.loginButton.disabled = true;
    elements.loginButton.textContent = "正在登录…";

    try {
      const response = await fetch(
        `${baseUrl()}/auth/v1/token?grant_type=password`,
        {
          method: "POST",
          headers: {
            apikey: config.anonKey,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            email: elements.email.value.trim(),
            password: elements.password.value,
          }),
        }
      );
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.msg || data.error_description || "邮箱或密码不正确");
      }

      state.session = {
        access_token: data.access_token,
        refresh_token: data.refresh_token,
        expires_at: Date.now() + Number(data.expires_in || 3600) * 1000,
        email: data.user?.email || elements.email.value.trim(),
      };
      sessionStorage.setItem(sessionKey, JSON.stringify(state.session));
      elements.password.value = "";
      showDashboard();
      await loadRecords();
    } catch (error) {
      showLoginMessage(error.message || "登录失败");
    } finally {
      elements.loginButton.disabled = false;
      elements.loginButton.textContent = "登录后台";
    }
  }

  async function handleSignup() {
    showLoginMessage("");
    const email = elements.email.value.trim();
    const password = elements.password.value;
    if (!email || password.length < 6) {
      showLoginMessage("请先填写邮箱和至少 6 位密码。");
      return;
    }

    elements.signupButton.disabled = true;
    elements.signupButton.textContent = "正在创建…";
    try {
      const response = await fetch(`${baseUrl()}/auth/v1/signup`, {
        method: "POST",
        headers: {
          apikey: config.anonKey,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ email, password }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.msg || data.error_description || "创建账号失败");
      }

      if (data.access_token) {
        state.session = {
          access_token: data.access_token,
          refresh_token: data.refresh_token,
          expires_at: Date.now() + Number(data.expires_in || 3600) * 1000,
          email: data.user?.email || email,
        };
        sessionStorage.setItem(sessionKey, JSON.stringify(state.session));
        elements.password.value = "";
        showDashboard();
        await loadRecords();
      } else {
        showLoginMessage("账号已创建。请先点击邮件里的确认链接，再回来登录。");
      }
    } catch (error) {
      showLoginMessage(error.message || "创建账号失败");
    } finally {
      elements.signupButton.disabled = false;
      elements.signupButton.textContent = "首次使用：创建教师账号";
    }
  }

  async function ensureFreshSession() {
    if (!state.session) return false;
    if (state.session.expires_at > Date.now() + 30_000) return true;
    if (!state.session.refresh_token) return false;

    try {
      const response = await fetch(
        `${baseUrl()}/auth/v1/token?grant_type=refresh_token`,
        {
          method: "POST",
          headers: {
            apikey: config.anonKey,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ refresh_token: state.session.refresh_token }),
        }
      );
      const data = await response.json();
      if (!response.ok) throw new Error("session expired");
      state.session = {
        access_token: data.access_token,
        refresh_token: data.refresh_token,
        expires_at: Date.now() + Number(data.expires_in || 3600) * 1000,
        email: data.user?.email || state.session.email,
      };
      sessionStorage.setItem(sessionKey, JSON.stringify(state.session));
      return true;
    } catch (error) {
      clearSession();
      return false;
    }
  }

  async function loadRecords() {
    if (!(await ensureFreshSession())) {
      showLogin();
      showLoginMessage("登录已过期，请重新登录。");
      return;
    }

    elements.refreshButton.disabled = true;
    elements.refreshButton.textContent = "刷新中…";
    try {
      const fields = [
        "id",
        "attempt_id",
        "name",
        "student_id",
        "college",
        "score",
        "correct_count",
        "status",
        "submit_reason",
        "started_at",
        "completed_at",
      ].join(",");
      const response = await fetch(
        `${baseUrl()}/rest/v1/exam_attempts?select=${fields}&order=completed_at.desc`,
        { headers: authHeaders() }
      );
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.message || data.hint || `HTTP ${response.status}`);
      }
      state.records = Array.isArray(data) ? data : [];
      renderDashboard();
      elements.lastUpdated.textContent = `最后更新：${formatDateTime(new Date().toISOString())}`;
      await loadGate();
    } catch (error) {
      if (String(error.message).includes("JWT")) {
        clearSession();
        showLogin();
      }
      showToast(`读取失败：${error.message}`);
    } finally {
      elements.refreshButton.disabled = false;
      elements.refreshButton.textContent = "刷新";
    }
  }

  function showDashboard() {
    elements.loginView.hidden = true;
    elements.dashboardView.hidden = false;
    elements.sessionBadge.textContent = state.session?.email || "教师账号";
    renderQrCode();
  }

  function showLogin() {
    elements.loginView.hidden = false;
    elements.dashboardView.hidden = true;
    elements.sessionBadge.textContent = "未登录";
  }

  function renderDashboard() {
    const completed = state.records.filter((record) => record.status === "completed");
    const invalidated = state.records.filter((record) => record.status === "invalidated");
    const scores = state.records.map((record) => Number(record.score) || 0);

    elements.statCount.textContent = String(state.records.length);
    elements.statAverage.textContent = scores.length
      ? (scores.reduce((sum, score) => sum + score, 0) / scores.length).toFixed(1)
      : "—";
    elements.statHighest.textContent = scores.length ? String(Math.max(...scores)) : "—";
    elements.statInvalidated.textContent = String(invalidated.length);
    renderTable();
  }

  function filteredRecords() {
    return state.records.filter((record) => {
      const statusMatch = state.status === "all" || record.status === state.status;
      const text = [record.name, record.student_id, record.college]
        .join(" ")
        .toLowerCase();
      return statusMatch && (!state.filter || text.includes(state.filter));
    });
  }

  function renderTable() {
    const records = filteredRecords();
    elements.resultsBody.replaceChildren();
    elements.emptyState.hidden = records.length > 0;

    for (const record of records) {
      const row = document.createElement("tr");

      row.append(
        cell(record.name),
        cell(record.student_id),
        cell(record.college),
        cell(formatScore(record.score), "score-cell"),
        cell(`${record.correct_count} / 30`)
      );

      const statusCell = document.createElement("td");
      const status = document.createElement("span");
      status.className = "status-pill";
      if (record.status === "invalidated") status.classList.add("is-invalid");
      status.textContent = record.status === "invalidated" ? "问卷作废" : "正常提交";
      status.title = record.submit_reason || "";
      statusCell.append(status);
      row.append(statusCell, cell(formatDateTime(record.completed_at)));

      const actionCell = document.createElement("td");
      const resetButton = document.createElement("button");
      resetButton.className = "reset-button";
      resetButton.type = "button";
      resetButton.textContent = "允许重考";
      resetButton.addEventListener("click", () => resetRecord(record));
      actionCell.append(resetButton);
      row.append(actionCell);
      elements.resultsBody.append(row);
    }
  }

  function cell(text, className = "") {
    const element = document.createElement("td");
    element.textContent = text || "—";
    if (className) element.className = className;
    return element;
  }

  async function resetRecord(record) {
    const confirmed = window.confirm(
      `确认授权 ${record.name}（${record.student_id}）重考一次吗？原记录会归档保留。`
    );
    if (!confirmed) return;

    elements.manualRetakeButton.disabled = true;
    try {
      await allowStudentRetake(record.student_id, false);
      await loadRecords();
    } catch (error) {
      showToast(`授权失败：${error.message}`);
    } finally {
      elements.manualRetakeButton.disabled = false;
    }
  }

  async function allowStudentRetake(studentId, notify = true) {
    const response = await fetch(
      `${baseUrl()}/rest/v1/rpc/teacher_allow_retake`,
      {
        method: "POST",
        headers: authHeaders(),
        body: JSON.stringify({ p_student_id: studentId }),
      }
    );
    const data = await response.json();
    if (!response.ok || !data?.ok) {
      throw new Error(data.message || `HTTP ${response.status}`);
    }
    if (notify) {
      elements.manualStudentId.value = "";
      showToast(`已允许学号 ${studentId} 重考一次`);
      await loadRecords();
    }
    return data;
  }

  function exportCsv() {
    const records = filteredRecords();
    const rows = [
      ["姓名", "学号", "学院", "得分", "答对题数", "状态", "作废原因", "开始时间", "提交时间", "考试编号"],
      ...records.map((record) => [
        record.name,
        record.student_id,
        record.college,
        formatScore(record.score),
        `${record.correct_count}/30`,
        record.status === "invalidated" ? "问卷作废" : "正常提交",
        record.submit_reason || "",
        formatDateTime(record.started_at),
        formatDateTime(record.completed_at),
        record.attempt_id,
      ]),
    ];
    const csv = `\uFEFF${rows
      .map((row) =>
        row.map((value) => `"${String(value).replace(/"/g, '""')}"`).join(",")
      )
      .join("\r\n")}`;
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `临床实践方法学成绩-${formatFileDate(new Date())}.csv`;
    document.body.append(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    showToast(`已导出 ${records.length} 条成绩`);
  }

  function logout() {
    clearSession();
    showLogin();
    showLoginMessage("");
  }

  async function loadGate() {
    try {
      const response = await fetch(
        `${baseUrl()}/rest/v1/rpc/teacher_get_exam_gate`,
        {
          method: "POST",
          headers: authHeaders(),
          body: "{}",
        }
      );
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || `HTTP ${response.status}`);
      renderGate(data);
    } catch (error) {
      elements.gateState.textContent = "读取失败";
      elements.gateState.classList.remove("is-open");
      elements.gateStatusText.textContent = error.message;
    }
  }

  function renderGate(data) {
    const open = Boolean(data?.open);
    elements.gateState.textContent = open ? "开放中" : data?.enabled ? "已关闭" : "未开启";
    elements.gateState.classList.toggle("is-open", open);
    elements.closeGateButton.disabled = !data?.enabled;

    if (open) {
      elements.gateStatusText.textContent =
        `允许半径 ${data.radius_m} 米，定位精度须优于 ${data.max_accuracy_m} 米；` +
        `${formatDateTime(data.close_at)} 自动关闭。`;
    } else if (data?.enabled) {
      elements.gateStatusText.textContent = "门禁已开启但当前不在有效时段，学生暂时不能开始考试。";
    } else {
      elements.gateStatusText.textContent = "门禁未开启，学生目前不能开始考试。";
    }
  }

  async function openExamGate() {
    if (!navigator.geolocation) {
      showToast("当前浏览器不支持定位");
      return;
    }

    elements.openGateButton.disabled = true;
    elements.openGateButton.textContent = "正在定位…";
    try {
      const position = await new Promise((resolve, reject) => {
        navigator.geolocation.getCurrentPosition(resolve, reject, {
          enableHighAccuracy: true,
          timeout: 15000,
          maximumAge: 0,
        });
      });
      const radius = Math.max(
        20,
        Math.min(5000, Number(elements.radiusInput.value) || 300)
      );
      const duration = Math.max(
        5,
        Math.min(240, Number(elements.durationInput.value) || 30)
      );
      const response = await fetch(
        `${baseUrl()}/rest/v1/rpc/teacher_open_exam_gate`,
        {
          method: "POST",
          headers: authHeaders(),
          body: JSON.stringify({
            p_latitude: position.coords.latitude,
            p_longitude: position.coords.longitude,
            p_radius_m: radius,
            p_duration_minutes: duration,
          }),
        }
      );
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || `HTTP ${response.status}`);
      showToast("考场门禁已开启");
      await loadGate();
    } catch (error) {
      showToast(
        error?.code === 1
          ? "定位权限被拒绝，无法开启考场"
          : `开启失败：${error.message || error}`
      );
    } finally {
      elements.openGateButton.disabled = false;
      elements.openGateButton.textContent = "使用我的当前位置开启";
    }
  }

  async function closeExamGate() {
    elements.closeGateButton.disabled = true;
    try {
      const response = await fetch(
        `${baseUrl()}/rest/v1/rpc/teacher_close_exam_gate`,
        {
          method: "POST",
          headers: authHeaders(),
          body: "{}",
        }
      );
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || `HTTP ${response.status}`);
      showToast("考场门禁已关闭");
      await loadGate();
    } catch (error) {
      showToast(`关闭失败：${error.message}`);
    }
  }

  function renderQrCode() {
    const studentUrl = new URL(elements.examModeSelect.value, location.href).href;
    elements.studentLink.href = studentUrl;
    elements.studentLink.textContent = "打开学生考试入口";
    if (!window.qrcode) {
      elements.examQr.textContent = "二维码生成失败";
      return;
    }

    try {
      const qr = window.qrcode(0, "M");
      qr.addData(studentUrl);
      qr.make();
      elements.examQr.innerHTML = qr.createImgTag(5, 12, "考试入口二维码");
    } catch (error) {
      elements.examQr.textContent = "二维码生成失败";
    }
  }

  function clearSession() {
    state.session = null;
    sessionStorage.removeItem(sessionKey);
  }

  function readSession() {
    try {
      return JSON.parse(sessionStorage.getItem(sessionKey) || "null");
    } catch (error) {
      return null;
    }
  }

  function authHeaders() {
    return {
      apikey: config.anonKey,
      Authorization: `Bearer ${state.session.access_token}`,
      "Content-Type": "application/json",
    };
  }

  function baseUrl() {
    return String(config.url).replace(/\/+$/, "");
  }

  function showLoginMessage(message) {
    elements.loginMessage.textContent = message;
  }

  function showToast(message) {
    elements.toast.textContent = message;
    elements.toast.classList.add("is-visible");
    window.clearTimeout(showToast.timer);
    showToast.timer = window.setTimeout(
      () => elements.toast.classList.remove("is-visible"),
      2800
    );
  }

  function formatScore(value) {
    const number = Number(value);
    return Number.isInteger(number) ? String(number) : number.toFixed(1);
  }

  function formatDateTime(value) {
    if (!value) return "—";
    return new Intl.DateTimeFormat("zh-CN", {
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hour12: false,
    }).format(new Date(value));
  }

  function formatFileDate(date) {
    return [
      date.getFullYear(),
      String(date.getMonth() + 1).padStart(2, "0"),
      String(date.getDate()).padStart(2, "0"),
    ].join("");
  }
})();
