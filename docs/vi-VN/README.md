<h1 align="center">
  <img src="../ecu-overview.svg" width="100%" alt="ECU cho Unreal Engine · Phát triển bằng C++, kiểm tra Blueprint ở chế độ chỉ đọc, tạo và chỉnh sửa Actor Blueprint sau khi được phê duyệt" />
</h1>

<p align="center" lang="vi-VN"><strong>Cùng trợ lý lập trình AI lên kế hoạch, biên dịch, kiểm thử và rà soát plugin cũng như mã điều khiển lối chơi trên Unreal Engine 5.9 với C++ là ngôn ngữ chính. Mặc định, ECU chẩn đoán Blueprint hiện có ở chế độ chỉ đọc. Bạn có thể yêu cầu chỉnh sửa trong một phạm vi của Actor Blueprint hiện có hoặc tạo một Actor Blueprint duy nhất. Mỗi thao tác cần có yêu cầu riêng, rõ ràng và phải được xem trước và phê duyệt. ECU hỗ trợ 22 ứng dụng.</strong></p>

<p align="center">
  <a href="../../README.md" lang="en">English</a> ·
  <a href="../zh-CN/README.md" lang="zh-CN">简体中文</a> ·
  <a href="../zh-TW/README.md" lang="zh-TW">繁體中文</a> ·
  <a href="../ja-JP/README.md" lang="ja-JP">日本語</a> ·
  <strong lang="vi-VN">Tiếng&nbsp;Việt</strong> ·
  <a href="../ar/README.md" lang="ar">العربية</a> ·
  <a href="../bn/README.md" lang="bn">বাংলা</a> ·
  <a href="../ko-KR/README.md" lang="ko-KR">한국어</a> ·
  <a href="../th/README.md" lang="th">ไทย</a><br />
  <a href="../de-DE/README.md" lang="de-DE">Deutsch</a> ·
  <a href="../es/README.md" lang="es">Español</a> ·
  <a href="../fr-FR/README.md" lang="fr-FR">Français</a> ·
  <a href="../it-IT/README.md" lang="it-IT">Italiano</a> ·
  <a href="../pl/README.md" lang="pl">Polski</a> ·
  <a href="../pt-BR/README.md" lang="pt-BR">Português&nbsp;(Brasil)</a> ·
  <a href="../ru/README.md" lang="ru">Русский</a> ·
  <a href="../tr/README.md" lang="tr">Türkçe</a> ·
  <a href="../uk-UA/README.md" lang="uk-UA">Українська</a>
</p>

<p align="center">
  <a href="https://discord.gg/p5sjzMGJkx"><img src="https://img.shields.io/badge/Discord-ECU-5865F2?logo=discord&amp;logoColor=white" alt="Discord" /></a>
  <a href="https://www.npmjs.com/package/@mrbusysky/ecu"><img src="https://img.shields.io/npm/v/@mrbusysky/ecu" alt="ECU · npm" /></a>
  <a href="https://www.npmjs.com/package/@mrbusysky/ecu"><img src="https://img.shields.io/npm/dw/@mrbusysky/ecu?label=ECU&amp;logo=npm" alt="npm · ECU / 7d" /></a>
  <a href="#support"><img src="https://img.shields.io/badge/Support-ECU-F0A133?logo=githubsponsors&amp;logoColor=white" alt="Ủng hộ ECU" /></a>
</p>

<a name="start"></a>

## Bắt đầu nhanh

Bạn cần Node.js 22 trở lên và npm. Để biên dịch C++, hãy cài bộ công cụ tương thích với Unreal trên Windows, macOS hoặc Linux. Bạn có thể xem trước các thay đổi mà không cần mở trình biên tập.

```sh
npx @mrbusysky/ecu@latest setup
```

Chọn các ứng dụng bạn dùng và kiểm tra đường dẫn đích trước khi xác nhận. Làm theo hướng dẫn đăng ký của trình cài đặt, khởi động lại ứng dụng rồi kiểm tra phiên bản và các lỗi được báo.

```sh
npx @mrbusysky/ecu@latest status --offline
```

[Tài liệu gốc tiếng Anh](../../README.md) · [Cài đặt](../installation.md) · [Khả năng tương thích](../../COMPATIBILITY.md) · [Hướng dẫn khắc phục sự cố](../troubleshooting.md)

<a name="support"></a>

## Đối tác và nhà tài trợ

Nguồn tài trợ giúp chúng tôi thử nghiệm khả năng tương thích trên các dự án Unreal thực tế. Nếu muốn chia sẻ dự án mẫu hoặc tham gia thử nghiệm, hãy cho chúng tôi biết nền tảng, phiên bản Unreal và ứng dụng bạn dùng trên Discord.

[Ủng hộ ECU](../../SPONSORING.md) · [Patreon](https://www.patreon.com/cw/mrbusysky) · [Buy Me a Coffee](https://buymeacoffee.com/mrsky) · [Discord](https://discord.gg/p5sjzMGJkx)

[Ứng dụng được hỗ trợ](#clients) · [Cài đặt và cập nhật](#installation) · [Trình biên tập và Unreal MCP](#mcp) · [Plugin đầu tiên](#first-plugin) · [Quy trình làm việc](#workflows) · [Biên dịch dự án hoặc plugin](#build) · [Tác nhân và quy ước Unreal](#agents) · [Hook và an toàn](#hooks) · [Thiết lập và công cụ](#settings) · [Khắc phục sự cố](#troubleshooting) · [Câu hỏi thường gặp](#faq) · [Đóng góp và hỗ trợ](#contribute)

<a name="clients"></a>

## Ứng dụng được hỗ trợ

| Kiểu tích hợp | Ứng dụng và mã đích |
| --- | --- |
| Plugin được quản lý | Claude Code (`claude`), Codex (`codex`), Antigravity (`antigravity`) |
| Gói tích hợp tùy chọn | Kimi Code (`kimi`), Gemini CLI (`gemini`), CodeBuddy (`codebuddy`), Qoder (`qoder`) |
| Hook tùy chọn | Grok Build editor / Cursor (`cursor`), OpenCode (`opencode`), GitHub Copilot (`copilot`), Grok Build terminal (`grok`), Qwen Code (`qwen`), Mistral Vibe (`mistral-vibe`), Hermes Agent (`hermes`), OpenClaw (`openclaw`), Kiro (`kiro`), Pi Coding Agent (`pi`) |
| Chỉ dùng kỹ năng | Zed (shared Agent Skills) (`zed`), JoyCode (`joycode`), AdaL (`adal`), Trae (`trae`), DeepSeek Harness (`deepseek`) |

Mỗi ứng dụng chỉ nên dùng một cách cài đặt. Trình cài đặt có hướng dẫn sẽ thay thế danh sách đã chọn. Để thêm ứng dụng mà vẫn giữ các mục hiện tại, hãy chạy lệnh xem trước sau từ thư mục gốc của dự án.

```sh
npx @mrbusysky/ecu@latest install --target cursor,opencode --project . --dry-run
```

Chỉ bỏ `--dry-run` sau khi xem kỹ kết quả. Bỏ `--project .` để cài cho tài khoản người dùng. `--target all` chọn ba plugin được quản lý, còn `--target portable` chọn cả 19 đích dùng kỹ năng độc lập. Chỉ bật `--native` cho ứng dụng được hỗ trợ trong dự án đáng tin cậy.

<a name="installation"></a>

## Cài đặt và cập nhật

Nếu dùng trình cài đặt quản lý bản sao từ Git, hãy lưu kho mã ở nơi cố định. Kiểm tra kết quả xem trước rồi mới chạy lệnh cuối.

```sh
git clone https://github.com/mrbusysky/ecu.git
cd ecu
node cli/ecu.mjs doctor --offline
node cli/ecu.mjs setup --target all --offline --dry-run
```

```sh
node cli/ecu.mjs setup
```

Khi dùng gói phát hành, hãy đối chiếu mã kiểm tra với `SHA256SUMS` trước khi cài. Nếu đăng ký thủ công, hãy dùng `ecu-local` thay cho kho plugin được quản lý `ecu-managed`. Làm theo hướng dẫn dành cho ứng dụng của bạn.

Mặc định, ECU không tự kiểm tra bản cập nhật. Xem trước thay đổi, sao lưu phần đã chỉnh sửa và làm theo các bước làm mới ứng dụng. Nếu vẫn thấy kỹ năng cũ, hãy kiểm tra xem có bản cài thứ hai không.

[GitHub Releases](../installation.md#install-from-a-github-release) · [ecu-managed](../installation.md#update-a-managed-installation) · [ecu-local](../../README.md#manual-checkout) · [Kỹ năng độc lập](../installation.md#portable-skills) · [DeepSeek Harness](../installation.md#deepseek-harness) · [DeepSeek + OpenCode](../../README.md#deepseek-with-opencode)

Từ thư mục ECU, xem trước việc cài đặt [kỹ năng cho dự án Unreal](../installation.md#unreal-project-skills) vào `Skills/ECU/`. Chỉ bỏ `--dry-run` sau khi kiểm tra đường dẫn. Phần cài đặt cho ứng dụng khách được quản lý riêng.

```sh
node cli/ecu.mjs install --unreal --project "path/to/project" --offline --dry-run
```

<a name="mcp"></a>

## Trình biên tập và Unreal MCP

Bật Unreal MCP và các bộ công cụ cần thiết trong trình biên tập. All Toolsets là tùy chọn. Chọn ứng dụng đã cập nhật trong Unreal Assistant. Bảng trợ lý sẽ tự kết nối ứng dụng với trình biên tập. MCP không có cơ chế xác thực. Chỉ dùng trên máy cục bộ qua 127.0.0.1, gửi từng yêu cầu một và dùng lại danh sách công cụ khi kết nối còn hiệu lực.

Ưu tiên các công cụ có thể gọi trực tiếp. Trong chế độ tìm kiếm, chỉ gọi `list_toolsets` khi cần. Trình biên tập có thể vẫn đang chạy dù công cụ này không xuất hiện.

- **Edit → Plugins → Unreal MCP**
- **Edit → Editor Preferences → Unreal Assistant**

Nếu dùng dòng lệnh, hãy khởi chạy trợ lý từ thư mục chứa tệp `.uproject`. Trước tiên, thiết lập kết nối một lần cho mỗi dự án. Với Claude Code hoặc Codex, nhập lệnh tương ứng trong bảng điều khiển của trình biên tập.

| Ứng dụng | Unreal Engine |
| --- | --- |
| Claude Code | `ModelContextProtocol.GenerateClientConfig ClaudeCode` → `.mcp.json` |
| Codex | `ModelContextProtocol.GenerateClientConfig Codex` → `.codex/config.toml` |
| Antigravity | Manage MCP Servers → View raw config |

Codex chỉ tạo `.codex/config.toml` nếu tệp chưa tồn tại. Giữ lại các thiết lập hiện có. Trong Antigravity, mở cấu hình dạng văn bản và thêm mục sau vào `mcpServers`.

```text
"unreal-mcp": { "serverUrl": "http://127.0.0.1:8000/mcp" }
```

### Kiểm tra thiết lập

| Ứng dụng | Chẩn đoán | Lập kế hoạch |
| --- | --- | --- |
| Claude Code | `/ecu:doctor` | `/ecu:plan` |
| Codex | `$ecu:doctor` | `$ecu:plan` |
| Antigravity | `/ecu-doctor` | `/ecu-plan` |
| Kỹ năng độc lập | `ecu-doctor` | `ecu-plan` |

Yêu cầu ứng dụng chạy kỹ năng theo tên. Công cụ chẩn đoán kiểm tra dự án, phiên bản Unreal, bộ công cụ biên dịch và MCP. Trong Codex, kiểm tra các hook tại `/hooks` rồi cài tác nhân bằng `$ecu:install-agents`. Claude Code có lệnh `/ecu:install-rules`.

<a name="first-plugin"></a>

## Plugin đầu tiên

**Yêu cầu mẫu**

> `/ecu:new-editor-plugin OrbitCheck` Thêm vào trình đơn Tools một mục liệt kê các texture không được material nào sử dụng. Cho tôi xem danh sách tệp dự kiến thay đổi và các bài kiểm thử. Chờ tôi duyệt rồi mới sửa mã.

Kiểm tra cấu trúc mô-đun, các phụ thuộc và xung đột tên. Sau khi duyệt, viết một bài kiểm thử tự động chưa thể chạy thành công, triển khai tính năng rồi xác nhận plugin tải được, trình đơn hoạt động và các bài kiểm thử đều đạt. Rà soát thay đổi trước khi commit.

<a name="workflows"></a>

## Quy trình làm việc

Bảng dưới đây liệt kê 42 quy trình theo cú pháp Claude Code. Thay `/ecu:` bằng `$ecu:` cho Codex, `/ecu-` cho Antigravity hoặc `ecu-` cho kỹ năng độc lập. Khi cần biên dịch, đóng gói trò chơi hoặc kiểm tra vật liệu, bạn phải gọi trực tiếp lệnh tương ứng.

| Lệnh | Mục đích |
| --- | --- |
| `/ecu:doctor [folder]` | Kiểm tra môi trường và đề xuất cách khắc phục |
| `/ecu:plan <what>` | Lên kế hoạch cho mô-đun và kiểm thử rồi chờ phê duyệt |
| `/ecu:new-editor-plugin <Name> [what]` | Xem trước và tạo plugin Editor, Runtime hoặc kết hợp cả hai |
| `/ecu:add-module <plugin> <Name> [Type] [LoadingPhase]` | Thêm mô-đun và cập nhật tệp mô tả |
| `/ecu:add-menu-button <where> <label>` | Thêm thao tác vào trình đơn hoặc thanh công cụ |
| `/ecu:add-editor-tab <Name>` | Tạo thẻ Slate có thể neo vào cửa sổ |
| `/ecu:add-details-customization <Type>` | Tùy chỉnh bảng Details |
| `/ecu:add-settings-page <what>` | Thêm tùy chọn cá nhân vào Editor Preferences hoặc giá trị mặc định dùng chung vào Project Settings. |
| `/ecu:add-asset-type <Name>` | Định nghĩa loại tài nguyên, lớp tạo tài nguyên và tiền tố tên |
| `/ecu:add-commandlet <Name>` | Xem trước tác vụ hàng loạt không cần giao diện |
| `/ecu:add-mcp-toolset <what>` | Cho phép gọi chức năng của plugin qua Unreal MCP |
| `/ecu:add-replicated-feature <what>` | Đồng bộ dữ liệu qua mạng và kiểm tra yêu cầu trên máy chủ |
| `/ecu:add-online-service <feature> [service]` | Tích hợp đăng nhập, phiên chơi hoặc thành tích |
| `/ecu:add-dedicated-server [platform]` | Kiểm tra khả năng hỗ trợ và tách riêng mã máy chủ chuyên dụng |
| `/ecu:add-backend-service <feature> [provider]` | Chọn nhà cung cấp và lập kế hoạch kiểm thử ngoại tuyến |
| `/ecu:editor-script <task> [folder]` | Xem trước tác vụ Python hàng loạt chỉ chạy trong trình biên tập |
| `/ecu:blueprint [object-path] <question>` | Mặc định theo dõi luồng thực thi và dữ liệu của Blueprint hiện có ở chế độ chỉ đọc. Mỗi thao tác cần có yêu cầu riêng, rõ ràng và phải được xem trước và phê duyệt. ECU có thể chỉnh sửa trong một phạm vi của Actor Blueprint hiện có hoặc tạo một Actor Blueprint duy nhất trong thư mục đã kiểm tra, dùng đúng tên có tiền tố `BP_` đã được duyệt. Không ghi đè tài sản hiện có. |
| `/ecu:review-blueprint-creation <question>` | Dựa vào dữ liệu được cung cấp để kiểm tra tên, vị trí đích và điều kiện lưu Actor Blueprint. |
| `/ecu:trace-blueprint-branches <question>` | Dựa vào dữ liệu được cung cấp để lần theo các nhánh Blueprint và so sánh giá trị giữa các thể hiện. |
| `/ecu:review-blueprint-undo-redo <question>` | Kiểm tra kết quả hoàn tác và làm lại trong Blueprint trước và sau khi biên dịch, chỉ dựa trên dữ liệu được cung cấp và không thay đổi trạng thái trình biên tập. |
| `/ecu:diagnose-missing-assets [asset path] <question>` | Theo dõi tài nguyên bị thiếu hoặc tải sai từ tham chiếu ban đầu đến nơi sử dụng khi chạy mà không thay đổi dự án. |
| `/ecu:review-game-features <question>` | Chỉ dựa trên dữ liệu được cung cấp để kiểm tra các quan hệ phụ thuộc của plugin Game Feature tùy chọn và quá trình thêm, gỡ thành phần mà không thay đổi dự án. |
| `/ecu:review-level-switches <question>` | So sánh giá trị hiện tại với giá trị đã lưu và chỉ ra những thay đổi chưa lưu có thể bị mất khi chuyển màn, tải lại màn hoặc tạo màn mới. Giữ nguyên trạng thái trình biên tập. |
| `/ecu:trace-ability <question>` | Dựa vào nhật ký có sẵn để chẩn đoán các vấn đề về cấp và kích hoạt kỹ năng, chi phí sử dụng, thời gian hồi chiêu và dự đoán phía máy khách trong GAS. Không kích hoạt kỹ năng hay thay đổi trạng thái trò chơi. |
| `/ecu:trace-mass-smart-objects <question>` | Chỉ dùng bản ghi bạn cung cấp để kiểm tra các thay đổi do bộ xử lý Mass Entity thực hiện, quá trình đồng bộ dữ liệu từ Mass sang Actor và việc đặt chỗ trong Smart Object. Không thay đổi dự án. |
| `/ecu:trace-pcg <question>` | Chỉ dùng bản ghi bạn cung cấp để chẩn đoán tình trạng đồ thị PCG trong Unreal cho kết quả thiếu, không nhất quán hoặc chậm ở từng ô. Không tạo lại nội dung. |
| `/ecu:check-generated-layout <question>` | Chỉ dùng bản ghi bạn cung cấp để kiểm tra riêng khả năng tái tạo cùng bố cục màn chơi và khả năng đi đến các lối ra bắt buộc. Không chạy lại trình tạo màn chơi. |
| `/ecu:trace-animation <question>` | Chỉ dùng đồ thị hoặc bản ghi tư thế bạn cung cấp để tìm nguyên nhân các xương cần chuyển động vẫn đứng yên khi phát montage. Không truy vấn trình chỉnh sửa hay xuất đồ thị từ đó. |
| `/ecu:inspect-material-shaders <question>` | Chỉ dùng các bản ghi bạn cung cấp để kiểm tra vật liệu được gán cho lưới, các giá trị tham số bị ghi đè và các kết nối trong đồ thị. Phân biệt số liệu thống kê shader với thời gian xử lý đo được trên GPU. Không thay đổi trình chỉnh sửa hay bản xem trước chưa lưu. |
| `/ecu:trace-gameplay-ui <question>` | Theo dõi tiêu điểm, đường đi của dữ liệu đầu vào, các lần gọi hàm callback lặp lại và giá trị hiển thị sai trong UMG, Slate và CommonUI mà không thay đổi trò chơi hay trình chỉnh sửa. |
| `/ecu:fab <question>` | Tìm sản phẩm và người bán trên Fab cùng các tài nguyên trong thư viện của bạn. So sánh giá theo giấy phép và khả năng tương thích, giải thích trạng thái nhập dựa trên nhật ký mà không tải tệp xuống. Khi bạn yêu cầu nhập một nội dung cụ thể, ECU hiển thị thông tin chi tiết và chờ bạn phê duyệt trước khi tải xuống. |
| `/ecu:fix-crash <symptom or report>` | Đối chiếu dữ liệu sự cố với bản biên dịch và tái hiện lỗi |
| `/ecu:profile <scenario and metric>` | So sánh các phép đo hiệu năng có thể lặp lại |
| `/ecu:upgrade-engine <current> to <target>` | Kiểm tra khả năng tương thích và lập kế hoạch nâng cấp Unreal an toàn |
| `/ecu:build [--project <path>] [--target <name>] [--plugin <name>] [--mode <operation>] [--package] [--no-reopen]` | Chọn đích rồi biên dịch hoặc chuẩn bị tệp khởi chạy |
| `/ecu:validate-content <scope>` | Dùng các bộ kiểm tra C++ hiện có để xác thực tài nguyên |
| `/ecu:package-game Win64 Development [--smoke <map>]` | Đóng gói trò chơi và tùy chọn kiểm tra bản đồ khởi động |
| `/ecu:test [filter]` | Chạy kiểm thử tự động trong trình biên tập hoặc không có giao diện |
| `/ecu:review [base or files]` | Rà soát độc lập và xếp hạng vấn đề theo mức độ nghiêm trọng |
| `/ecu:fix-bug <what goes wrong>` | Tái hiện lỗi bằng kiểm thử rồi xác minh cách sửa |
| `/ecu:refactor <what>` | Tổ chức lại mã mà vẫn giữ nguyên hành vi |
| `/ecu:refactor-clean [scope]` | Chỉ xóa mã đã xác nhận là không dùng sau khi được phê duyệt |

<a name="build"></a>

## Biên dịch dự án hoặc plugin

Live Coding có thể xử lý một số thay đổi trong thân hàm. Hãy đóng trình biên tập khi sửa tệp tiêu đề, thông tin phản chiếu, `Build.cs`, `.uplugin` hoặc thêm mô-đun hay plugin. Kiểm tra `Version` và `VersionName` trước khi biên dịch bản cập nhật plugin.

Phiên trợ lý trong bảng sẽ kết thúc khi bạn đóng trình biên tập. Lưu công việc, kiểm tra đích, tự đóng trình biên tập rồi chạy tệp đã chuẩn bị. Mở lại dự án để xác minh kết quả. Việc chuẩn bị tệp chưa biên dịch mã.

| OS | `Saved/ECU/` |
| --- | --- |
| Windows | `ECUBuild.bat` |
| macOS | `ECUBuild.command` |
| Linux | `ECUBuild.sh` |

Khi làm việc từ dòng lệnh, hãy xác nhận trước khi đóng trình biên tập. Dùng `--no-reopen` nếu muốn giữ trình biên tập ở trạng thái đóng. Thay đích và đường dẫn mẫu bằng giá trị thực.

| Mục đích | Lệnh |
| --- | --- |
| Tạo lại tệp dự án cho IDE mà không biên dịch | `/ecu:build --mode regenerate` |
| Tạo lại tệp và biên dịch | `/ecu:build --target PilotEditor --mode regenerate-build` |

### Kiểm tra bản biên dịch sau lần mở đầu tiên

Chạy lệnh ở thư mục gốc kho ECU với các tùy chọn biên dịch ban đầu. Lệnh kiểm tra trạng thái không biên dịch hay ghi vào `Saved/ECU/`. Nếu kết quả là `stale`, hãy xem thay đổi trước khi biên dịch phần bị ảnh hưởng.

```sh
node scripts/build-project.mjs --project "C:/Projects/Pilot" --status
```

### Đóng gói

Theo mặc định, gói plugin bao gồm mã nguồn. Lệnh thứ hai tạo gói đã biên dịch cho nền tảng máy tính hiện tại. Thử trong dự án mới dùng đúng bản Unreal đã biên dịch plugin. Giữ toàn bộ gói, kể cả `Source/` chứa tệp tiêu đề công khai cùng quy tắc mô-đun và `Intermediate/` chứa dữ liệu cho trình liên kết.

```text
/ecu:build --plugin OrbitCheck --package
/ecu:build --plugin OrbitCheck --package --binary-only
```

Trò chơi được đóng gói riêng. Thay bản đồ mẫu bằng bản đồ khởi động của bạn.

```text
/ecu:package-game Win64 Development --smoke /Game/Maps/Entry
```

[UE 5.9](../../COMPATIBILITY.md#repeat-the-unreal-check) · [--binary-only](../../skills/unreal-standards/references/plugin-packaging.md#binary-only-distribution)

<a name="agents"></a>

## Tác nhân và quy ước Unreal

| ECU | Mục đích |
| --- | --- |
| `ecu:ue-planner` | Thiết kế mô-đun, phân chia trách nhiệm và lên kế hoạch kiểm thử |
| `ecu:ue-test-writer` | Viết kiểm thử tự động trước khi triển khai |
| `ecu:ue-build-resolver` | Sửa lỗi biên dịch với ít thay đổi nhất |
| `ecu:ue-cpp-reviewer` | Rà soát C++ độc lập mà không chỉnh sửa mã |

Các ứng dụng dùng kỹ năng độc lập nhận hướng dẫn theo vai trò. Hai kỹ năng chung `unreal-standards` và `unreal-mcp` hướng dẫn về quy ước và tích hợp trình biên tập. Viết logic trò chơi bằng C++, chỉ dùng Python trong trình biên tập và bảo toàn tham chiếu Blueprint khi đổi tên ký hiệu.

<a name="hooks"></a>

## Hook và an toàn

Các hook được tin cậy kiểm tra ngữ cảnh phiên, bảo vệ tệp được tạo tự động và thư mục Unreal, đồng thời có thể định dạng C++ bằng `clang-format`. Kỹ năng độc lập mặc định không có hook. Xem kỹ các tích hợp riêng của ứng dụng trước khi bật.

Giữ bản sao lưu. Khi khôi phục một plugin có mã nguồn trên Windows x64, hãy kiểm tra bản xem trước chỉ dành cho plugin đó. Dọn toàn bộ đích biên dịch có thể ảnh hưởng đến mô-đun khác. Đừng xóa các thư mục `Binaries`, `Intermediate` hoặc `Saved` của dự án để xử lý nhanh.

[Hook tùy chọn](../installation.md#native-client-matrix) · [Win64 x64](../troubleshooting.md#recover-one-plugin-on-windows-x64)

<a name="settings"></a>

## Thiết lập và công cụ

| ECU | Mục đích |
| --- | --- |
| `UE_ENGINE_DIR` | Thư mục gốc chứa `Engine/` |
| `ECU_IN_EDITOR=1` / `0` | Ghi đè cơ chế tự nhận biết phiên trong trình biên tập |
| `ECU_OFFLINE=1` | Tắt kiểm tra cập nhật từ xa |

Xem trước bản biên dịch từ thư mục gốc kho mã trước khi chuẩn bị tệp khởi chạy. Xem danh sách tập lệnh để tạo khung mã, kiểm tra phiên bản, phân tích mô-đun và kiểm thử không cần giao diện.

```sh
node scripts/build-project.mjs --project "C:/Projects/Pilot"
```

[Tập lệnh](../../README.md#helper-scripts) · [Khả năng tương thích](../../COMPATIBILITY.md)

<a name="troubleshooting"></a>

## Khắc phục sự cố

Nếu thiếu kỹ năng, hãy kiểm tra phạm vi cài đặt, khởi động lại ứng dụng và kiểm tra quyền chạy hook. Nếu không kết nối được MCP, kiểm tra trình biên tập, plugin và cấu hình rồi kết nối lại sau khi khởi động lại. Nếu có yêu cầu chờ duyệt, xem kỹ thao tác trước khi thử lại.

[Hướng dẫn khắc phục sự cố](../troubleshooting.md) · [Unreal MCP](../../README.md#connect-the-unreal-mcp)

<a name="faq"></a>

## Câu hỏi thường gặp

**ECU có tạo Blueprint không?**

Có. Theo mặc định, `/ecu:blueprint` kiểm tra Blueprint hiện có ở chế độ chỉ đọc. Để tạo một Actor Blueprint duy nhất hoặc chỉnh sửa trong một phạm vi của Actor Blueprint hiện có, bạn cần yêu cầu riêng từng thao tác một cách rõ ràng, xem trước và phê duyệt. ECU kiểm tra xem thư mục con trong phần nội dung dự án có tồn tại và cho phép ghi hay không, đồng thời xác nhận tên chưa được dùng. ECU dùng đúng tên có tiền tố `BP_` đã được duyệt và không ghi đè tài sản hiện có. ECU mặc định dùng C++ cho logic trò chơi, giữ nguyên các tham chiếu hiện có và không mở thêm quyền truy cập từ Blueprint vào mã C++.

**Dùng đích nào cho Grok Build?**

Dùng `cursor` cho trình biên tập hoặc Cursor và `grok` cho dòng lệnh.

**Kết quả biên dịch nằm ở đâu?**

Giữ `Saved/ECU/BuildResult.json` cho đến khi phiên sau xác minh đầu vào và đầu ra. Chế độ xem trước mặc định không tạo kết quả hoặc tệp khởi chạy.

<a name="contribute"></a>

## Đóng góp và hỗ trợ

Gửi bản sửa dịch vào nhánh `dev`. Giữ nguyên lệnh và mã định danh. Ghi rõ ứng dụng và các bước đã thử. Ẩn đường dẫn riêng tư và dữ liệu dự án trong báo cáo. Báo riêng các vấn đề bảo mật.

[Đóng góp](../../CONTRIBUTING.md#your-first-pull-request) · [Báo cáo lỗ hổng](../../SECURITY.md) · [GitHub Issues](https://github.com/mrbusysky/ecu/issues/new/choose)

Dự án độc lập theo giấy phép MIT, không liên kết với Epic Games hay Anthropic. [MIT](../../LICENSE)
