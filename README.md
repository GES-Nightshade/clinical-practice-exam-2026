# 临床实践方法学期末考试

适用于 GitHub Pages 的纯前端随机考试页面。

- 每次随机抽取 30 道单选题
- 25 分钟倒计时，刷新后按原截止时间继续
- 同一浏览器设备仅允许开始一次
- 第一次切换页面或应用时警告，第二次自动提交当前答案
- 题库使用 AES-256-GCM 加密，解密密钥只在通过定位门禁后由数据库返回
- 可接入 Supabase 自动上传成绩，并由教师后台集中查看、导出

## 本地预览

在本目录启动任意静态文件服务器，并访问 `index.html`。不要直接双击 HTML 文件，因为浏览器安全上下文可能阻止加密题库加载。

## 部署

将本目录发布到任意支持 HTTPS 的静态站点即可。当前页面不依赖第三方服务、字体或脚本。

## 评分

每题 1 分，满分 30 分，最终得分等于答对题数。

## Supabase 成绩汇总

1. 在 Supabase SQL Editor 中执行 `supabase/schema.sql`。
2. 再执行 `supabase/geofence.sql`，启用考场定位门禁。
3. 再执行 `supabase/retake.sql`，启用教师手动授权重考。
4. 再执行 `supabase/teacher-details.sql` 和 `supabase/presence.sql`。
5. 在 Supabase Authentication 中创建教师邮箱/密码账号。
6. 将教师邮箱加入 `exam_teachers` 白名单。
7. 把项目 URL 和公开 `anon` key 填入 `supabase-config.js`。
8. 学生通过 `index.xhtml` 考试，教师通过 `teacher.xhtml` 登录查看成绩。

答案核对与计分都在数据库函数中完成，学生前端修改本地分数不会改变服务器成绩。

## 防作弊边界

本地设备锁依赖浏览器 Cookie、localStorage 和 IndexedDB，清除站点数据、更换浏览器或使用无痕窗口可以绕过本地锁。启用 Supabase 后，服务器会按学号拒绝重复成绩，并通过短时有效的定位凭证检查学生是否位于教师设定的考场半径内。

浏览器定位仍可能被开发工具或虚拟定位软件伪造。若需要更强的现场核验，应增加教师现场扫码签到、一人一码或学校统一身份认证。
