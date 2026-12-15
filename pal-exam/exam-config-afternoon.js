/*
 * 本地/静态部署配置。
 *
 * 将 supabase.url 和 supabase.anonKey 留空时：
 * - 学生端可直接使用昵称进入考试；
 * - 成绩仅保存在当前设备；
 * - 教师端不启用云端汇总。
 *
 * 如需教师端集中查看成绩，请先执行 supabase/init.sql，再填写 Supabase 配置。
 * accessCode 仅用于静态题库加密，不应被视为真正保密的服务端密钥。
 */
window.__EXAM_SETTINGS__ = Object.freeze({
  title: "全国籼米统一招生考试",
  questionCount: 100,
  durationMinutes: 60,
  accessCode: "XJ-2026-NATIONAL-RICE-7K3Q-9M2X",
  musicUrl: "",
  musicUrls: [
    "https://gcore.jsdelivr.net/gh/GES-Nightshade/clinical-practice-exam-2026@pal-exam-v6/pal-exam/audio/yujian-jianghu.mp3",
    "https://gcore.jsdelivr.net/gh/GES-Nightshade/clinical-practice-exam-2026@pal-exam-v6/pal-exam/audio/huijian-wenqing.mp3",
    "https://gcore.jsdelivr.net/gh/GES-Nightshade/clinical-practice-exam-2026@pal-exam-v6/pal-exam/audio/huimeng-youxian.mp3",
  ],
});

window.__EXAM_SUPABASE__ = Object.freeze({
  url: "https://xcrnbcwvopfzahlzloeg.supabase.co",
  anonKey: "sb_publishable_aOQ9p4sfQv4zFsWQRZBvJQ_hWmVWHIj",
});
