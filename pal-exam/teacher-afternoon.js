(() => {
  "use strict";

  const config = window.__EXAM_SUPABASE__ || {};
  const sessionKey = "cpm_teacher_session_v1";
  const state = {
    session: null,
    records: [],
    filter: "",
    status: "all",
    bankQuestions: new Map(),
    bankError: null,
    detailRecord: null,
    gateMode: "duration",
  };

  const elements = {
    loginView: document.querySelector("#login-view"),
    dashboardView: document.querySelector("#dashboard-view"),
    loginForm: document.querySelector("#login-form"),
    email: document.querySelector("#teacher-email"),
    password: document.querySelector("#teacher-password"),
    loginButton: document.querySelector("#login-button"),
    signupButton: document.querySelector("#signup-button"),
    resendButton: document.querySelector("#resend-button"),
    passwordResetButton: document.querySelector("#password-reset-button"),
    loginMessage: document.querySelector("#login-message"),
    sessionBadge: document.querySelector("#session-badge"),
    lastUpdated: document.querySelector("#last-updated"),
    refreshButton: document.querySelector("#refresh-button"),
    exportButton: document.querySelector("#export-button"),
    exportQuestionStatsButton: document.querySelector("#export-question-stats-button"),
    logoutButton: document.querySelector("#logout-button"),
    searchInput: document.querySelector("#search-input"),
    statusFilter: document.querySelector("#status-filter"),
    resultsBody: document.querySelector("#results-body"),
    emptyState: document.querySelector("#empty-state"),
    gateStatusText: document.querySelector("#gate-status-text"),
    gateState: document.querySelector("#gate-state"),
    durationInput: document.querySelector("#duration-input"),
    gateModeButtons: [...document.querySelectorAll("[data-gate-mode]")],
    gateDurationField: document.querySelector("#gate-duration-field"),
    gateStartField: document.querySelector("#gate-start-field"),
    gateEndField: document.querySelector("#gate-end-field"),
    gateStartInput: document.querySelector("#gate-start-input"),
    gateEndInput: document.querySelector("#gate-end-input"),
    onlineTotal: document.querySelector("#online-total"),
    onlineExamCount: document.querySelector("#online-exam-count"),
    onlineEntryCount: document.querySelector("#online-entry-count"),
    onlineResultCount: document.querySelector("#online-result-count"),
    onlineStatus: document.querySelector("#online-status"),
    onlineUsers: document.querySelector("#online-users"),
    openGateButton: document.querySelector("#open-gate-button"),
    closeGateButton: document.querySelector("#close-gate-button"),
    examQr: document.querySelector("#exam-qr"),
    studentLink: document.querySelector("#student-link"),
    manualNickname: document.querySelector("#manual-nickname"),
    manualRetakeButton: document.querySelector("#manual-retake-button"),
    statCount: document.querySelector("#stat-count"),
    statAverage: document.querySelector("#stat-average"),
    statHighest: document.querySelector("#stat-highest"),
    statInvalidated: document.querySelector("#stat-invalidated"),
    feedbackList: document.querySelector("#teacher-feedback-list"),
    detailModal: document.querySelector("#detail-modal"),
    detailTitle: document.querySelector("#detail-title"),
    detailSummary: document.querySelector("#detail-summary"),
    detailList: document.querySelector("#detail-list"),
    detailClose: document.querySelector("#detail-close"),
    exportAdmissionNoticeButton: document.querySelector("#export-admission-notice-button"),
    exportDetailButton: document.querySelector("#export-detail-button"),
    toast: document.querySelector("#teacher-toast"),
  };

  init();

  async function init() {
    bindEvents();
    if (!configured()) {
      showLoginMessage("云端汇总尚未配置；本地考试可直接使用学生端。");
      elements.loginButton.disabled = true;
      elements.signupButton.disabled = true;
      elements.resendButton.disabled = true;
      elements.passwordResetButton.disabled = true;
      return;
    }

    state.session = readSession();
    try {
      if (state.session && (await ensureFreshSession())) {
        await verifyTeacherWhitelist(state.session.access_token);
        showDashboard();
        await loadRecords();
      } else {
        clearSession();
        showLogin();
      }
    } catch (error) {
      clearSession();
      showLogin();
      showLoginMessage(error.message || "请重新登录教师端。");
    }
    window.setInterval(() => {
      if (!elements.dashboardView.hidden) loadRecords(true);
    }, 15000);
  }

  function bindEvents() {
    elements.loginForm.addEventListener("submit", handleLogin);
    elements.signupButton.addEventListener("click", handleSignup);
    elements.resendButton.addEventListener("click", handleResend);
    elements.passwordResetButton.addEventListener("click", handlePasswordReset);
    elements.refreshButton.addEventListener("click", () => loadRecords(false));
    elements.exportButton.addEventListener("click", exportCsv);
    elements.exportQuestionStatsButton.addEventListener("click", exportQuestionStatistics);
    elements.logoutButton.addEventListener("click", logout);
    elements.openGateButton.addEventListener("click", openExamGate);
    elements.closeGateButton.addEventListener("click", closeExamGate);
    for (const button of elements.gateModeButtons) {
      button.addEventListener("click", () => {
        setGateMode(button.dataset.gateMode || "duration");
      });
    }
    initializeGateScheduleInputs();
    elements.manualRetakeButton.addEventListener("click", () => {
      const nickname = elements.manualNickname.value.trim();
      if (!nickname) {
        showToast("请先输入考试昵称");
        return;
      }
      elements.manualRetakeButton.disabled = true;
      allowStudentRetake(nickname)
        .catch((error) => showToast(`授权失败：${error.message}`))
        .finally(() => {
          elements.manualRetakeButton.disabled = false;
        });
    });
    elements.detailClose.addEventListener("click", closeDetail);
    elements.detailModal.addEventListener("click", (event) => {
      if (event.target === elements.detailModal) closeDetail();
    });
    elements.exportDetailButton.addEventListener("click", exportDetailCsv);
    elements.exportAdmissionNoticeButton.addEventListener(
      "click",
      downloadTeacherAdmissionNotice,
    );
    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape" && !elements.detailModal.hidden) closeDetail();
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

  async function verifyTeacherWhitelist(accessToken) {
    const response = await fetch(`${baseUrl()}/rest/v1/rpc/is_exam_teacher`, {
      method: "POST",
      headers: {
        apikey: config.anonKey,
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
      },
      body: "{}",
    });
    const allowed = await response.json().catch(() => false);
    if (!response.ok) {
      throw new Error("无法验证教师权限，请稍后重试。");
    }
    if (allowed !== true) {
      throw new Error("该邮箱尚未加入教师白名单，请联系管理员在 Supabase 中添加。");
    }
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
        const rawMessage = data.msg || data.error_description || "";
        if (/email not confirmed/i.test(rawMessage)) {
          throw new Error("邮箱尚未验证，请先点击邮件中的确认链接，再回来登录。");
        }
        if (/invalid login credentials/i.test(rawMessage)) {
          throw new Error(
            "账号未注册或密码不正确。请先创建账号，或点击下方“发送密码重置邮件”。",
          );
        }
        throw new Error(rawMessage || "邮箱或密码不正确");
      }

      await verifyTeacherWhitelist(data.access_token);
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
        await verifyTeacherWhitelist(data.access_token);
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

  async function handleResend() {
    showLoginMessage("");
    const email = elements.email.value.trim();
    if (!email) {
      showLoginMessage("请先填写教师邮箱，再重新发送验证邮件。");
      elements.email.focus();
      return;
    }

    elements.resendButton.disabled = true;
    elements.resendButton.textContent = "正在重新发送…";
    try {
      const response = await fetch(`${baseUrl()}/auth/v1/resend`, {
        method: "POST",
        headers: {
          apikey: config.anonKey,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ type: "signup", email }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(data.msg || data.error_description || `HTTP ${response.status}`);
      }
      showLoginMessage("验证邮件已重新发送。请点击邮件中的确认链接后再登录。");
    } catch (error) {
      showLoginMessage(`发送失败：${error.message || "请稍后重试"}`);
    } finally {
      elements.resendButton.disabled = false;
      elements.resendButton.textContent = "没有收到验证邮件？重新发送";
    }
  }

  async function handlePasswordReset() {
    showLoginMessage("");
    const email = elements.email.value.trim();
    if (!email) {
      showLoginMessage("请先填写教师邮箱，再发送密码重置邮件。");
      elements.email.focus();
      return;
    }

    elements.passwordResetButton.disabled = true;
    elements.passwordResetButton.textContent = "正在发送…";
    try {
      const response = await fetch(`${baseUrl()}/auth/v1/recover`, {
        method: "POST",
        headers: {
          apikey: config.anonKey,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ email }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(data.msg || data.error_description || `HTTP ${response.status}`);
      }
      showLoginMessage(
        "如果该邮箱已注册，密码重置邮件已经发送。请点击邮件链接设置新密码后再登录。",
      );
    } catch (error) {
      showLoginMessage(`发送失败：${error.message || "请稍后重试"}`);
    } finally {
      elements.passwordResetButton.disabled = false;
      elements.passwordResetButton.textContent = "忘记密码？发送密码重置邮件";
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

  async function loadRecords(silent = false) {
    if (!(await ensureFreshSession())) {
      showLogin();
      showLoginMessage("登录已过期，请重新登录。");
      return;
    }

    if (!silent) {
      elements.refreshButton.disabled = true;
      elements.refreshButton.textContent = "刷新中…";
    }
    try {
      const response = await fetch(
        `${baseUrl()}/rest/v1/rpc/teacher_list_exam_attempts`,
        {
          method: "POST",
          headers: authHeaders(),
          body: "{}",
        }
      );
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.message || data.hint || `HTTP ${response.status}`);
      }
      state.records = Array.isArray(data) ? data : [];
      renderDashboard();
      elements.lastUpdated.textContent = `最后更新：${formatDateTime(new Date().toISOString())}`;
      await loadFeedback();
      await loadGate();
      await loadOnlineStatus();
      try {
        await ensureExamBank();
      } catch (error) {
        state.bankError = error;
      }
    } catch (error) {
      if (String(error.message).includes("JWT")) {
        clearSession();
        showLogin();
      }
      if (!silent) showToast(`读取失败：${error.message}`);
    } finally {
      if (!silent) {
        elements.refreshButton.disabled = false;
        elements.refreshButton.textContent = "刷新";
      }
    }
  }

  function showDashboard() {
    elements.loginView.hidden = true;
    elements.dashboardView.hidden = false;
    elements.sessionBadge.textContent = state.session?.email || "已登录";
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
      const text = `${record.nickname || ""} ${record.province || ""} ${record.first_choice_school_name || ""} ${record.admission_school_name || ""}`.toLowerCase();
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
        cell(record.nickname),
        cell(record.province || "散修"),
        cell(record.first_choice_school_name || "未填报"),
        cell(admissionResultLabel(record)),
        cell(formatScore(record.score), "score-cell"),
        cell(`${record.correct_count} / 100`)
      );

      const statusCell = document.createElement("td");
      const status = document.createElement("span");
      status.className = "status-pill";
      if (record.status === "invalidated" || record.is_banned) {
        status.classList.add("is-invalid");
      }
      status.textContent = record.is_banned
        ? "取消并封禁"
        : record.status === "invalidated"
          ? "问卷作废"
          : "正常提交";
      status.title = record.is_banned
        ? record.ban_reason || record.submit_reason || ""
        : record.submit_reason || "";
      statusCell.append(status);
      row.append(statusCell, cell(formatDateTime(record.completed_at)));

      const actionCell = document.createElement("td");
      const detailButton = document.createElement("button");
      detailButton.className = "detail-button";
      detailButton.type = "button";
      detailButton.textContent = "查看明细";
      detailButton.addEventListener("click", () => openDetail(record));

      const resetButton = document.createElement("button");
      resetButton.className = "reset-button";
      resetButton.type = "button";
      resetButton.textContent = record.is_banned ? "不可重考" : "允许重考";
      resetButton.disabled = Boolean(record.is_banned);
      resetButton.addEventListener("click", () => resetRecord(record));

      const banButton = document.createElement("button");
      banButton.className = "ban-button";
      banButton.type = "button";
      banButton.textContent = record.is_banned ? "已封禁" : "取消并封禁";
      banButton.disabled = Boolean(record.is_banned);
      banButton.addEventListener("click", () => banRecord(record));

      actionCell.append(detailButton, resetButton, banButton);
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

  function admissionResultLabel(record) {
    if (record.is_banned) return "成绩取消/账号已封禁";
    if (record.status === "invalidated") return "问卷作废";
    if (record.first_choice_admitted && record.admission_school_name) {
      return `一志愿上岸：${record.admission_school_name}`;
    }
    if (record.admission_school_name) {
      return record.first_choice_school_name
        ? `调剂录取：${record.admission_school_name}`
        : `常规志愿录取：${record.admission_school_name}`;
    }
    return record.first_choice_school_name ? "尚未录取/待完成志愿" : "未填报";
  }

  async function ensureExamBank() {
    if (state.bankQuestions.size) return;

    const keyData = window.__EXAM_SETTINGS__?.accessCode;
    if (typeof keyData !== "string" || !keyData) {
      throw new Error("题库密钥未配置");
    }

    const payloadResponse = await fetch("./bank.enc.json", { cache: "no-store" });
    if (!payloadResponse.ok) throw new Error("无法读取加密题库");
    const payload = await payloadResponse.json();
    const subtle = window.crypto.subtle;
    const material = await subtle.importKey(
      "raw",
      new TextEncoder().encode(keyData),
      "PBKDF2",
      false,
      ["deriveKey"]
    );
    const key = await subtle.deriveKey(
      {
        name: "PBKDF2",
        hash: "SHA-256",
        salt: fromBase64(payload.salt),
        iterations: payload.iterations,
      },
      material,
      { name: "AES-GCM", length: 256 },
      false,
      ["decrypt"]
    );
    const plaintext = await subtle.decrypt(
      { name: "AES-GCM", iv: fromBase64(payload.iv) },
      key,
      fromBase64(payload.data)
    );
    const bank = JSON.parse(new TextDecoder().decode(plaintext));
    state.bankQuestions = new Map(
      bank.questions.map((question) => [Number(question.id), question])
    );
    state.bankError = null;
  }

  async function openDetail(record) {
    try {
      await ensureExamBank();
    } catch (error) {
      showToast(`无法读取逐题明细：${error.message}`);
      return;
    }

    state.detailRecord = record;
    const invalid = record.status === "invalidated";
    const canDownloadAdmission =
      record.status === "completed" &&
      !record.is_banned &&
      Boolean(record.admission_school_name);
    elements.exportAdmissionNoticeButton.disabled = !canDownloadAdmission;
    elements.exportAdmissionNoticeButton.title = canDownloadAdmission
      ? ""
      : "该考生尚未录取、成绩已作废或账号已封禁";
    elements.detailTitle.textContent = `${record.nickname} · 逐题明细`;
    elements.detailSummary.textContent =
      `${record.province || "散修"}｜` +
      `${record.first_choice_school_name ? `第一志愿 ${record.first_choice_school_name}` : "未填一志愿"}｜` +
      `${admissionResultLabel(record)}｜` +
      `${invalid ? "问卷作废（计 0 分）" : `得分 ${formatScore(record.score)} / 100`}｜` +
      `答对 ${record.correct_count} / 100`;
    elements.detailList.replaceChildren();

    const answers = record.answers || {};
    const questionIds = Array.isArray(record.question_ids) ? record.question_ids : [];
    questionIds.forEach((questionId, index) => {
      const question = state.bankQuestions.get(Number(questionId));
      if (!question) return;

      const selected = String(answers[questionId] || "").toUpperCase();
      const isCorrect = selected === question.answer;
      const item = document.createElement("article");
      item.className = "detail-question";
      if (!isCorrect) item.classList.add("is-wrong");

      const heading = document.createElement("div");
      heading.className = "detail-question-heading";
      const number = document.createElement("span");
      number.className = "detail-number";
      number.textContent = String(index + 1);
      const prompt = document.createElement("h3");
      prompt.textContent = question.prompt;
      heading.append(number, prompt);

      const answerLine = document.createElement("div");
      answerLine.className = "detail-answer-line";
      const studentAnswer = optionSummary(question, selected);
      const correctAnswer = optionSummary(question, question.answer);
      const chosen = document.createElement("span");
      chosen.append("学生答案：");
      const chosenStrong = document.createElement("strong");
      chosenStrong.textContent = selected ? studentAnswer : "未作答";
      chosen.append(chosenStrong);
      const correct = document.createElement("span");
      correct.append("正确答案：");
      const correctStrong = document.createElement("strong");
      correctStrong.textContent = correctAnswer;
      correct.append(correctStrong);
      answerLine.append(chosen, correct);

      const options = document.createElement("details");
      options.className = "detail-options";
      const optionsSummary = document.createElement("summary");
      optionsSummary.textContent = "查看全部选项";
      const list = document.createElement("ol");
      list.setAttribute("type", "A");
      for (const option of question.options) {
        const optionItem = document.createElement("li");
        optionItem.textContent = option.text;
        list.append(optionItem);
      }
      options.append(optionsSummary, list);
      item.append(heading, answerLine, options);
      elements.detailList.append(item);
    });

    elements.detailModal.hidden = false;
    elements.detailClose.focus();
  }

  async function downloadTeacherAdmissionNotice() {
    const record = state.detailRecord;
    if (
      !record ||
      record.status !== "completed" ||
      record.is_banned ||
      !record.admission_school_name
    ) {
      showToast("该考生没有可下载的录取通知书。");
      return;
    }
    if (!window.PalAdmissionNotice?.render) {
      showToast("录取通知书生成器加载失败，请刷新教师端。");
      return;
    }

    elements.exportAdmissionNoticeButton.disabled = true;
    elements.exportAdmissionNoticeButton.textContent = "正在生成…";
    try {
      const schools = window.__EXAM_ADMISSIONS__?.schools || [];
      const school = schools.find(
        (item) =>
          item.id === record.admission_school_id ||
          item.name === record.admission_school_name,
      );
      const blob = await window.PalAdmissionNotice.render({
        nickname: record.nickname,
        schoolName: record.admission_school_name,
        tenet: school?.tenet || "",
        slogan: school?.slogan || "",
        score: record.score,
        province: record.province || "散修",
        completedAt: record.completed_at,
        firstChoice: Boolean(record.first_choice_admitted),
      });
      const safe = (value) =>
        String(value || "考生")
          .replace(/[\\/:*?"<>|]/g, "_")
          .trim()
          .slice(0, 28);
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `录取通知书_${safe(record.nickname)}_${safe(record.admission_school_name)}.png`;
      document.body.append(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 4000);
      showToast("录取通知书已生成");
    } catch (error) {
      showToast(`生成失败：${error.message || error}`);
    } finally {
      elements.exportAdmissionNoticeButton.disabled = false;
      elements.exportAdmissionNoticeButton.textContent = "下载录取通知书";
    }
  }

  function optionSummary(question, answer) {
    if (!answer) return "未作答";
    const option = question.options.find((item) => item.key === answer);
    return `${answer}. ${option?.text || ""}`;
  }

  function closeDetail() {
    elements.detailModal.hidden = true;
    state.detailRecord = null;
  }

  function exportDetailCsv() {
    const record = state.detailRecord;
    if (!record) return;

    const rows = [
      ["序号", "题目", "学生答案", "正确答案", "是否正确"],
      ...(record.question_ids || []).map((questionId, index) => {
        const question = state.bankQuestions.get(Number(questionId));
        if (!question) return [index + 1, "题目数据缺失", "", "", ""];
        const selected = String(record.answers?.[questionId] || "").toUpperCase();
        return [
          index + 1,
          question.prompt,
          optionSummary(question, selected),
          optionSummary(question, question.answer),
          selected === question.answer ? "正确" : "错误",
        ];
      }),
    ];
    downloadCsv(
      rows,
      `逐题明细-${record.nickname}-${formatFileDate(new Date())}.csv`
    );
  }

  function fromBase64(value) {
    const binary = atob(value);
    return Uint8Array.from(binary, (character) => character.charCodeAt(0));
  }

  async function banRecord(record) {
    const reason = window.prompt(
      `确认取消昵称“${record.nickname}”的成绩并永久封禁该账号吗？\n请输入封禁原因（可留空）：`,
      record.ban_reason || "违规行为",
    );
    if (reason === null) return;

    try {
      const response = await fetch(
        `${baseUrl()}/rest/v1/rpc/teacher_invalidate_and_ban`,
        {
          method: "POST",
          headers: authHeaders(),
          body: JSON.stringify({
            p_nickname: record.nickname,
            p_reason: reason.trim(),
          }),
        },
      );
      const data = await response.json();
      if (!response.ok || !data?.ok) {
        throw new Error(data?.message || `HTTP ${response.status}`);
      }
      showToast("成绩已取消，账号已封禁");
      await loadRecords();
    } catch (error) {
      showToast(`操作失败：${error.message}`);
    }
  }

  async function resetRecord(record) {
    const confirmed = window.confirm(
      `确认授权昵称“${record.nickname}”重考一次吗？原记录会归档保留。`
    );
    if (!confirmed) return;

    elements.manualRetakeButton.disabled = true;
    try {
      await allowStudentRetake(record.nickname, false);
      await loadRecords();
    } catch (error) {
      showToast(`授权失败：${error.message}`);
    } finally {
      elements.manualRetakeButton.disabled = false;
    }
  }

  async function allowStudentRetake(nickname, notify = true) {
    const response = await fetch(
      `${baseUrl()}/rest/v1/rpc/teacher_allow_retake`,
      {
        method: "POST",
        headers: authHeaders(),
        body: JSON.stringify({ p_nickname: nickname }),
      }
    );
    const data = await response.json();
    if (!response.ok || !data?.ok) {
      throw new Error(data.message || `HTTP ${response.status}`);
    }
    if (notify) {
      elements.manualNickname.value = "";
      showToast(`已允许昵称“${nickname}”重考一次`);
      await loadRecords();
    }
    return data;
  }

  async function exportQuestionStatistics() {
    try {
      await ensureExamBank();
    } catch (error) {
      showToast(`无法导出逐题作答统计：${error.message}`);
      return;
    }

    const records = state.records.filter(
      (record) => record.status === "completed" && !record.is_banned,
    );
    const questions = [...state.bankQuestions.entries()].sort(
      (left, right) => Number(left[0]) - Number(right[0]),
    );
    const optionKeys = [
      ...new Set(
        questions.flatMap(([, question]) =>
          (question.options || []).map((option) => String(option.key || "").toUpperCase()),
        ),
      ),
    ]
      .filter(Boolean)
      .sort((left, right) =>
        left.localeCompare(right, "zh-CN", { numeric: true }),
      );
    const totalRecords = records.length;
    const rows = [
      [
        "题号",
        "作品",
        "题目",
        "出题人",
        "难度",
        "正确答案",
        ...optionKeys.flatMap((key) => [
          `${key}选项`,
          `${key}选择人数`,
          `${key}选择占比`,
        ]),
        "作答人数",
        "未作答人数",
        "作答率",
        "答对人数",
        "正确率",
      ],
      ...questions.map(([questionId, question]) => {
        const optionCounts = new Map(optionKeys.map((key) => [key, 0]));
        for (const record of records) {
          const rawAnswer =
            record.answers?.[questionId] ?? record.answers?.[String(questionId)];
          const selected = String(rawAnswer || "").toUpperCase();
          if (optionCounts.has(selected)) {
            optionCounts.set(selected, optionCounts.get(selected) + 1);
          }
        }
        const answered = [...optionCounts.values()].reduce((sum, count) => sum + count, 0);
        const unanswered = Math.max(0, totalRecords - answered);
        const correctAnswer = String(question.answer || "").toUpperCase();
        const correct = optionCounts.get(correctAnswer) || 0;
        const answerRate = totalRecords > 0 ? `${((answered / totalRecords) * 100).toFixed(1)}%` : "0.0%";
        const accuracy = answered > 0 ? `${((correct / answered) * 100).toFixed(1)}%` : "0.0%";
        const optionCells = optionKeys.flatMap((key) => {
          const option = (question.options || []).find(
            (item) => String(item.key || "").toUpperCase() === key,
          );
          const count = optionCounts.get(key) || 0;
          const share = answered > 0 ? `${((count / answered) * 100).toFixed(1)}%` : "0.0%";
          return [`${key}. ${option?.text || ""}`, count, share];
        });
        return [
          questionId,
          question.sourceSheet,
          question.prompt,
          question.setter,
          question.difficulty,
          correctAnswer,
          ...optionCells,
          answered,
          unanswered,
          answerRate,
          correct,
          accuracy,
        ];
      }),
    ];

    downloadCsv(rows, `逐题作答统计-${formatFileDate(new Date())}.csv`, {
      message: `已导出 ${questions.length} 道题的选项作答统计`,
    });
  }

  function exportCsv() {
    const records = filteredRecords();
    const rows = [
      [
        "昵称",
        "所属地域",
        "第一志愿",
        "录取结果",
        "得分",
        "答对题数",
        "状态",
        "作废原因",
        "开始时间",
        "提交时间",
        "考试编号",
      ],
      ...records.map((record) => [
        record.nickname,
        record.province || "散修",
        record.first_choice_school_name || "未填报",
        admissionResultLabel(record),
        formatScore(record.score),
        `${record.correct_count}/100`,
        record.is_banned
          ? "取消成绩并封禁"
          : record.status === "invalidated"
            ? "问卷作废"
            : "正常提交",
        record.is_banned
          ? record.ban_reason || record.submit_reason || ""
          : record.submit_reason || "",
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
    link.download = `全国籼米统一招生考试成绩-${formatFileDate(new Date())}.csv`;
    document.body.append(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    showToast(`已导出 ${records.length} 条成绩`);
  }

  function downloadCsv(rows, filename, { message = "逐题明细已导出" } = {}) {
    const csv = `\uFEFF${rows
      .map((row) =>
        row.map((value) => `"${String(value).replace(/"/g, '""')}"`).join(",")
      )
      .join("\r\n")}`;
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    document.body.append(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    showToast(message);
  }

  async function loadFeedback() {
    try {
      const response = await fetch(
        `${baseUrl()}/rest/v1/rpc/teacher_list_exam_feedback`,
        {
          method: "POST",
          headers: authHeaders(),
          body: "{}",
        }
      );
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.message || `HTTP ${response.status}`);
      }
      const records = Array.isArray(data) ? data : [];
      elements.feedbackList.replaceChildren();
      if (!records.length) {
        const empty = document.createElement("p");
        empty.className = "teacher-feedback-empty";
        empty.textContent = "暂时没有考后反馈。";
        elements.feedbackList.append(empty);
        return;
      }
      for (const record of records) {
        const item = document.createElement("article");
        item.className = "teacher-feedback-item";
        const header = document.createElement("header");
        const author = document.createElement("strong");
        author.textContent = `${record.nickname} · ${record.province || "散修"}`;
        const time = document.createElement("span");
        time.textContent = formatDateTime(record.updated_at || record.created_at);
        header.append(author, time);
        const content = document.createElement("p");
        content.textContent = record.content;
        item.append(header, content);
        elements.feedbackList.append(item);
      }
    } catch (error) {
      elements.feedbackList.replaceChildren();
      const failed = document.createElement("p");
      failed.className = "teacher-feedback-empty";
      failed.textContent = `反馈读取失败：${error.message}`;
      elements.feedbackList.append(failed);
    }
  }

  function logout() {
    clearSession();
    window.location.reload();
  }

  function toDateTimeLocalValue(date) {
    const pad = (value) => String(value).padStart(2, "0");
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
  }

  function initializeGateScheduleInputs() {
    const now = new Date();
    const end = new Date(now.getTime() + 2 * 60 * 60 * 1000);
    if (!elements.gateStartInput.value) {
      elements.gateStartInput.value = toDateTimeLocalValue(now);
    }
    if (!elements.gateEndInput.value) {
      elements.gateEndInput.value = toDateTimeLocalValue(end);
    }
    setGateMode(state.gateMode);
  }

  function setGateMode(mode) {
    state.gateMode = mode === "range" ? "range" : "duration";
    const isRange = state.gateMode === "range";
    for (const button of elements.gateModeButtons) {
      const active = button.dataset.gateMode === state.gateMode;
      button.classList.toggle("is-active", active);
      button.setAttribute("aria-selected", String(active));
    }
    elements.gateDurationField.hidden = isRange;
    elements.gateStartField.hidden = !isRange;
    elements.gateEndField.hidden = !isRange;
    elements.openGateButton.textContent = isRange ? "按时间段开放" : "开放考试";
  }

  function readGateSchedule() {
    const start = new Date(elements.gateStartInput.value);
    const end = new Date(elements.gateEndInput.value);
    if (!elements.gateStartInput.value || Number.isNaN(start.getTime())) {
      throw new Error("请填写有效的开放时间。");
    }
    if (!elements.gateEndInput.value || Number.isNaN(end.getTime())) {
      throw new Error("请填写有效的关闭时间。");
    }
    if (end <= start) {
      throw new Error("关闭时间必须晚于开放时间。");
    }
    if (end <= new Date()) {
      throw new Error("关闭时间必须晚于当前时间。");
    }
    return { start, end };
  }

  async function loadOnlineStatus() {
    try {
      const response = await fetch(
        `${baseUrl()}/rest/v1/rpc/teacher_get_online_status`,
        {
          method: "POST",
          headers: authHeaders(),
          body: "{}",
        }
      );
      const data = await response.json();
      if (!response.ok || !data?.ok) {
        throw new Error(data?.message || `HTTP ${response.status}`);
      }
      renderOnlineStatus(data);
    } catch (error) {
      elements.onlineStatus.textContent =
        "在线统计暂时不可用，请确认已执行在线状态数据库迁移。";
    }
  }

  function renderOnlineStatus(data) {
    const total = Number(data.total_count) || 0;
    elements.onlineTotal.textContent = String(total);
    elements.onlineExamCount.textContent = String(Number(data.exam_count) || 0);
    elements.onlineEntryCount.textContent = String(Number(data.entry_count) || 0);
    elements.onlineResultCount.textContent = String(Number(data.result_count) || 0);
    elements.onlineStatus.textContent =
      `最近 75 秒活跃设备 · 最后更新：${formatDateTime(data.updated_at)}`;
    elements.onlineUsers.replaceChildren();

    const labels = {
      exam: "答题中",
      entry: "入场页",
      first_choice: "一志愿填报",
      result: "查看结果",
      other: "其他页面",
    };
    const users = Array.isArray(data.users) ? data.users : [];
    if (!users.length) {
      const empty = document.createElement("span");
      empty.className = "online-user-chip";
      empty.textContent = "当前暂无在线学生";
      elements.onlineUsers.append(empty);
      return;
    }

    for (const user of users) {
      const chip = document.createElement("span");
      chip.className = "online-user-chip";
      if (user.page_state === "exam") chip.classList.add("is-exam");
      const name = document.createElement("strong");
      name.textContent = user.nickname || "未填写昵称";
      const stateText = document.createElement("em");
      stateText.textContent = labels[user.page_state] || "在线";
      chip.append(name, stateText);
      elements.onlineUsers.append(chip);
    }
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
    const phase = data?.phase || (open ? "open" : data?.enabled ? "ended" : "disabled");
    elements.gateState.textContent =
      phase === "open"
        ? "开放中"
        : phase === "scheduled"
          ? "待开放"
          : phase === "ended"
            ? "已结束"
            : "未开启";
    elements.gateState.classList.toggle("is-open", open);
    elements.closeGateButton.disabled = !data?.enabled;

    if (phase === "open") {
      elements.gateStatusText.textContent =
        `考试开放中，${formatDateTime(data.close_at)} 自动关闭；不校验位置。`;
    } else if (phase === "scheduled") {
      elements.gateStatusText.textContent =
        `考试将于 ${formatDateTime(data.open_at)} 开放，${formatDateTime(data.close_at)} 自动关闭。`;
    } else if (phase === "ended") {
      elements.gateStatusText.textContent = "考试开放时间已结束，当前不能开始答题。";
    } else {
      elements.gateStatusText.textContent = "考试尚未开放，学生目前不能开始。";
    }
  }

  async function openExamGate() {
    elements.openGateButton.disabled = true;
    elements.openGateButton.textContent = "正在设置…";
    try {
      let endpoint = "teacher_open_exam_gate";
      let body;
      let successMessage = "考试已开放";
      if (state.gateMode === "range") {
        const { start, end } = readGateSchedule();
        endpoint = "teacher_schedule_exam_gate";
        body = {
          p_open_at: start.toISOString(),
          p_close_at: end.toISOString(),
        };
        successMessage = "已设置考试开放时间段";
      } else {
        const duration = Math.max(
          5,
          Math.min(240, Number(elements.durationInput.value) || 120)
        );
        body = { p_duration_minutes: duration };
      }
      const response = await fetch(
        `${baseUrl()}/rest/v1/rpc/${endpoint}`,
        {
          method: "POST",
          headers: authHeaders(),
          body: JSON.stringify(body),
        }
      );
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || `HTTP ${response.status}`);
      if (!data?.ok) throw new Error(data?.message || "设置失败");
      showToast(successMessage);
      await loadGate();
    } catch (error) {
      showToast(`设置失败：${error.message || error}`);
    } finally {
      elements.openGateButton.disabled = false;
      setGateMode(state.gateMode);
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
      showToast("考试已关闭");
      await loadGate();
    } catch (error) {
      showToast(`关闭失败：${error.message}`);
    }
  }

  function renderQrCode() {
    const studentUrl = new URL("./index-afternoon.xhtml", location.href).href;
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
