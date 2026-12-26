<h1 align="center">
  <img src="../ecu-overview.svg" width="100%" alt="Unreal Engine için ECU — C++ geliştirme, salt okunur Blueprint incelemesi ve onaylı Actor Blueprint oluşturma ve düzenleme" />
</h1>

<p align="center" lang="tr"><strong>Yapay zekâ destekli kodlama ajanınızla Unreal Engine 5.9 için C++ eklentilerini ve oynanış kodunu planlayın, derleyin, test edin ve gözden geçirin. Mevcut oynanış Blueprint’lerini varsayılan olarak salt okunur inceleyin. Her işlem için ayrı bir açık istek, önizleme ve onayla mevcut bir Actor Blueprint’te tek kapsamlı düzenleme yapabilir veya tek bir Actor Blueprint oluşturabilirsiniz. ECU 22 istemciyi destekler.</strong></p>

<p align="center">
  <a href="../../README.md" lang="en">English</a> ·
  <a href="../zh-CN/README.md" lang="zh-CN">简体中文</a> ·
  <a href="../zh-TW/README.md" lang="zh-TW">繁體中文</a> ·
  <a href="../ja-JP/README.md" lang="ja-JP">日本語</a> ·
  <a href="../vi-VN/README.md" lang="vi-VN">Tiếng&nbsp;Việt</a> ·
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
  <strong lang="tr">Türkçe</strong> ·
  <a href="../uk-UA/README.md" lang="uk-UA">Українська</a>
</p>

<p align="center">
  <a href="https://discord.gg/p5sjzMGJkx"><img src="https://img.shields.io/badge/Discord-ECU-5865F2?logo=discord&amp;logoColor=white" alt="Discord" /></a>
  <a href="https://www.npmjs.com/package/@mrbusysky/ecu"><img src="https://img.shields.io/npm/v/@mrbusysky/ecu" alt="ECU · npm" /></a>
  <a href="https://www.npmjs.com/package/@mrbusysky/ecu"><img src="https://img.shields.io/npm/dw/@mrbusysky/ecu?label=ECU&amp;logo=npm" alt="npm · ECU / 7d" /></a>
  <a href="#support"><img src="https://img.shields.io/badge/Support-ECU-F0A133?logo=githubsponsors&amp;logoColor=white" alt="ECU’yu destekleyin" /></a>
</p>

<a name="start"></a>

## Hızlı başlangıç

Node.js 22 veya daha yeni bir sürüm ile npm kullanın. C++ derlemek için Windows, macOS veya Linux sisteminize ve Unreal Engine sürümünüze uygun geliştirme araçlarını kurun. Editör kapalıyken kurulum planını inceleyebilirsiniz.

```sh
npx @mrbusysky/ecu@latest setup
```

İstemcilerinizi seçin ve onaylamadan önce hedef yolları kontrol edin. Yükleyicinin gösterdiği kayıt adımlarını izleyin, istemciyi yeniden başlatın ve sürüm ile bildirilen sorunları kontrol edin.

```sh
npx @mrbusysky/ecu@latest status --offline
```

[İngilizce başvuru kaynağı](../../README.md) · [Kurulum](../installation.md) · [Uyumluluk](../../COMPATIBILITY.md) · [Sorun giderme kılavuzu](../troubleshooting.md)

<a name="support"></a>

## İş ortakları ve sponsorlar

Sponsorluk desteğiyle gerçek Unreal Engine projelerinde uyumluluk testleri yapıyoruz. Örnek bir proje paylaşmak veya testlere yardımcı olmak için Discord üzerinden platformunuzu, motor sürümünüzü ve istemcinizi belirtin.

[ECU’yu destekleyin](../../SPONSORING.md) · [Patreon](https://www.patreon.com/cw/mrbusysky) · [Buy Me a Coffee](https://buymeacoffee.com/mrsky) · [Discord](https://discord.gg/p5sjzMGJkx)

[Desteklenen istemciler](#clients) · [Kurulum ve güncellemeler](#installation) · [Editör ve Unreal MCP](#mcp) · [İlk eklentiniz](#first-plugin) · [İş akışları](#workflows) · [Proje veya eklenti derleme](#build) · [Ajanlar ve Unreal Engine kuralları](#agents) · [Kancalar ve güvenlik](#hooks) · [Ayarlar ve araçlar](#settings) · [Sorun giderme](#troubleshooting) · [Sık sorulan sorular](#faq) · [Katkı ve destek](#contribute)

<a name="clients"></a>

## Desteklenen istemciler

| Entegrasyon | İstemciler ve hedef kimlikleri |
| --- | --- |
| Yükleyicinin yönettiği eklentiler | Claude Code (`claude`), Codex (`codex`), Antigravity (`antigravity`) |
| İsteğe bağlı paketler | Kimi Code (`kimi`), Gemini CLI (`gemini`), CodeBuddy (`codebuddy`), Qoder (`qoder`) |
| İsteğe bağlı kancalar (hooks) | Grok Build editor / Cursor (`cursor`), OpenCode (`opencode`), GitHub Copilot (`copilot`), Grok Build terminal (`grok`), Qwen Code (`qwen`), Mistral Vibe (`mistral-vibe`), Hermes Agent (`hermes`), OpenClaw (`openclaw`), Kiro (`kiro`), Pi Coding Agent (`pi`) |
| Yalnızca beceriler | Zed (shared Agent Skills) (`zed`), JoyCode (`joycode`), AdaL (`adal`), Trae (`trae`), DeepSeek Harness (`deepseek`) |

Her istemci için tek bir kurulum yöntemi seçin. Kurulum sihirbazı önceki seçiminizi yeni listeyle değiştirir. Mevcut istemcilerinizi koruyarak yenilerini eklemek için proje kök dizininde aşağıdaki komutla değişiklikleri önizleyin.

```sh
npx @mrbusysky/ecu@latest install --target cursor,opencode --project . --dry-run
```

Yalnızca planı inceledikten sonra `--dry-run` seçeneğini kaldırın. Kullanıcı hesabı genelinde kurulum için `--project .` seçeneğini atlayın. `--target all` yönetilen üç eklentiyi, `--target portable` ise taşınabilir becerileri destekleyen 19 istemcinin tümünü seçer. `--native` seçeneğini yalnızca güvendiğiniz projelerde ve desteklenen istemcilerde etkinleştirin.

<a name="installation"></a>

## Kurulum ve güncellemeler

Yükleyiciyi deponun yerel kopyasından çalıştırıyorsanız bu kopyayı kalıcı bir konumda tutun. Son komutu çalıştırmadan önce değişiklikleri inceleyin.

```sh
git clone https://github.com/mrbusysky/ecu.git
cd ecu
node cli/ecu.mjs doctor --offline
node cli/ecu.mjs setup --target all --offline --dry-run
```

```sh
node cli/ecu.mjs setup
```

Yayımlanan sürümün arşivinden kurulum yapmadan önce arşivin sağlama toplamını `SHA256SUMS` dosyasındaki değerle karşılaştırın. Elle kayıt yaparken yönetilen `ecu-managed` eklenti kataloğu yerine `ecu-local` kataloğunu kullanın. İstemcinizin talimatlarını izleyin.

Otomatik güncelleme denetimleri varsayılan olarak kapalıdır. Güncelleme planını inceleyin, yerel değişikliklerinizi koruyun ve istemciyi yenileme adımlarını izleyin. Eski becerileri hâlâ görüyorsanız ikinci bir kurulum olup olmadığını kontrol edin.

[GitHub Releases](../installation.md#install-from-a-github-release) · [ecu-managed](../installation.md#update-a-managed-installation) · [ecu-local](../../README.md#manual-checkout) · [Taşınabilir beceriler](../installation.md#portable-skills) · [DeepSeek Harness](../installation.md#deepseek-harness) · [DeepSeek + OpenCode](../../README.md#deepseek-with-opencode)

ECU klasöründe [Unreal proje becerilerinin](../installation.md#unreal-project-skills) `Skills/ECU/` dizinine kurulumunu önizleyin. Yolları doğruladıktan sonra `--dry-run` seçeneğini kaldırın. İstemci kurulumu ayrıdır.

```sh
node cli/ecu.mjs install --unreal --project "path/to/project" --offline --dry-run
```

<a name="mcp"></a>

## Editör ve Unreal MCP

Editörde Unreal MCP ve gereken araç kümelerini etkinleştirin. All Toolsets isteğe bağlıdır. Unreal Assistant içinde güncel bir istemci seçin. Panel, istemciyi editöre otomatik olarak bağlar. Unreal MCP kimlik doğrulaması yapmaz. Sunucuyu yalnızca yerel 127.0.0.1 adresinde çalıştırın ve bağlantı noktasını dışarıya açmayın. Araçları sırayla çağırın. Bağlantı sürdüğü sürece daha önce alınan araç listesini kullanın.

Önce doğrudan kullanılabilen araçları kullanın. Arama modunda `list_toolsets` aracını yalnızca gerektiğinde çağırın. Bu araç görünmese bile editör açık olabilir.

- **Edit → Plugins → Unreal MCP**
- **Edit → Editor Preferences → Unreal Assistant**

Terminalde ajanı `.uproject` dosyasının bulunduğu klasörden başlatın. Önce her proje için bağlantıyı bir kez yapılandırın. Claude Code veya Codex için ilgili komutu editör konsolunda çalıştırın.

| İstemci | Unreal Engine |
| --- | --- |
| Claude Code | `ModelContextProtocol.GenerateClientConfig ClaudeCode` → `.mcp.json` |
| Codex | `ModelContextProtocol.GenerateClientConfig Codex` → `.codex/config.toml` |
| Antigravity | Manage MCP Servers → View raw config |

Codex yalnızca dosya yoksa `.codex/config.toml` oluşturur. Mevcut ayarlarınızı koruyun. Antigravity içinde ham yapılandırmayı açın ve `mcpServers` bölümüne aşağıdaki girdiyi ekleyin.

```text
"unreal-mcp": { "serverUrl": "http://127.0.0.1:8000/mcp" }
```

### Kurulumu doğrulama

| İstemci | Tanılama | Planlama |
| --- | --- | --- |
| Claude Code | `/ecu:doctor` | `/ecu:plan` |
| Codex | `$ecu:doctor` | `$ecu:plan` |
| Antigravity | `/ecu-doctor` | `/ecu-plan` |
| Taşınabilir beceriler | `ecu-doctor` | `ecu-plan` |

Taşınabilir beceriler kullanıyorsanız istemciden beceriyi adıyla çalıştırmasını isteyin. Tanılama işlemi projeyi, motoru, derleme araçlarını ve MCP bağlantısını denetler. Codex içinde kancaları `/hooks` ile inceleyin ve ajanları `$ecu:install-agents` ile kurun. Claude Code için `/ecu:install-rules` komutu kullanılabilir.

<a name="first-plugin"></a>

## İlk eklentiniz

**Örnek istek**

> `/ecu:new-editor-plugin OrbitCheck` Tools menüsüne hiçbir materyalin kullanmadığı dokuları listeleyen bir komut ekle. Değiştirmeyi önerdiğin dosyaları ve ekleyeceğin testleri göster. Düzenlemeye başlamadan önce onayımı bekle.

Modül yapısını, bağımlılıkları ve ad çakışmalarını kontrol edin. Onaydan sonra başlangıçta başarısız olan bir otomasyon testi ekleyin. Özelliği geliştirin ve eklentinin yüklendiğini, menünün çalıştığını ve testlerin geçtiğini doğrulayın. Commit oluşturmadan önce değişiklikleri gözden geçirin.

<a name="workflows"></a>

## İş akışları

Aşağıdaki 42 iş akışı Claude Code söz dizimini kullanır. `/ecu:` öneki yerine Codex için `$ecu:`, Antigravity için `/ecu-`, taşınabilir beceriler için `ecu-` kullanın. Derleme, oyun paketleme ve materyal inceleme komutlarını açıkça çağırın.

| Komut | İşlev |
| --- | --- |
| `/ecu:doctor [folder]` | Ortamı denetler ve düzeltmeler önerir |
| `/ecu:plan <what>` | Modülleri ve testleri planlar, ardından onay bekler |
| `/ecu:new-editor-plugin <Name> [what]` | Editor, Runtime veya her iki modül türünü de içeren bir eklentinin yapısını gösterir ve eklentiyi oluşturur |
| `/ecu:add-module <plugin> <Name> [Type] [LoadingPhase]` | Modül ekler ve eklenti tanım dosyasını günceller |
| `/ecu:add-menu-button <where> <label>` | Menüye veya araç çubuğuna bir işlem ekler |
| `/ecu:add-editor-tab <Name>` | Sabitlenebilir bir Slate sekmesi oluşturur |
| `/ecu:add-details-customization <Type>` | Details panelini özelleştirir |
| `/ecu:add-settings-page <what>` | Kişisel ayarları Editor Preferences bölümüne, ortak varsayılan değerleri Project Settings bölümüne ekler. |
| `/ecu:add-asset-type <Name>` | Varlık türünü, fabrikasını ve ad önekini tanımlar |
| `/ecu:add-commandlet <Name>` | Grafik arayüzü olmadan çalışacak bir toplu işlemi önizler |
| `/ecu:add-mcp-toolset <what>` | Eklenti işlevlerini Unreal MCP üzerinden erişime açar |
| `/ecu:add-replicated-feature <what>` | Replikasyonu uygular ve sunucuda istekleri doğrular |
| `/ecu:add-online-service <feature> [service]` | Oturum açma, oturum yönetimi veya başarımları entegre eder |
| `/ecu:add-dedicated-server [platform]` | Özel sunucu desteğini denetler ve sunucu kodunu ayırır |
| `/ecu:add-backend-service <feature> [provider]` | Hizmet sağlayıcıyı seçer ve çevrimdışı testleri planlar |
| `/ecu:editor-script <task> [folder]` | Yalnızca editörde çalışacak bir Python toplu işlemini önizler |
| `/ecu:blueprint [object-path] <question>` | Varsayılan olarak mevcut Blueprint’i salt okunur inceler. Her işlem için ayrı bir açık istek, önizleme ve onay gerekir. Mevcut bir Actor Blueprint’te tek kapsamlı düzenleme yapar veya doğrulanmış bir klasörde, `BP_` ile başlayan onaylı adı aynen kullanarak tek bir Actor Blueprint oluşturur. Mevcut varlıkların üzerine yazmaz. |
| `/ecu:review-blueprint-creation <question>` | Verilen kayıtlardan Actor Blueprint adını, hedefini ve kaydetme koşullarını inceler. |
| `/ecu:trace-blueprint-branches <question>` | Verilen kayıtlardan Blueprint dallarını izler ve örneklerin değerlerini karşılaştırır. |
| `/ecu:review-blueprint-undo-redo <question>` | Yalnızca sağlanan kayıtları kullanarak derleme öncesinde ve sonrasında Blueprint üzerindeki Geri Al ve Yinele işlemlerinin sonuçlarını inceler. Düzenleyicinin durumunu değiştirmez. |
| `/ecu:diagnose-missing-assets [asset path] <question>` | Eksik veya hatalı yüklenen bir varlığı, projeyi değiştirmeden kaynak başvurusundan çalışma zamanında kullanıldığı yere kadar izler. |
| `/ecu:review-game-features <question>` | Projeyi değiştirmeden yalnızca sağlanan kayıtlara dayanarak isteğe bağlı Game Feature eklentilerinin bağımlılıklarını ve bileşenlerin aktörlere eklenip aktörlerden kaldırılmasını inceler. |
| `/ecu:review-level-switches <question>` | Mevcut değerleri kayıtlı değerlerle karşılaştırır. Başka bir seviyeye geçerken, seviyeyi yeniden yüklerken veya yeni bir seviye oluştururken hangi kaydedilmemiş değişikliklerin kaybolabileceğini belirtir. Editörün durumunu değiştirmez. |
| `/ecu:trace-ability <question>` | Mevcut kayıtlardan GAS’ta yeteneklerin nasıl verildiğini ve etkinleştirildiğini, maliyetleri, bekleme sürelerini ve istemci tarafındaki tahminleri inceler. Yetenekleri etkinleştirmez veya oyun durumunu değiştirmez. |
| `/ecu:trace-mass-smart-objects <question>` | Yalnızca sağlanan kayıtları kullanarak Mass Entity işlemcilerinin yaptığı güncellemeleri, Mass’ten aktörlere veri eşitlemeyi ve Smart Object yuvalarının ayrılmasını inceler. Projeyi değiştirmez. |
| `/ecu:trace-pcg <question>` | Yalnızca sağlanan kayıtları kullanarak Unreal PCG grafiğinin hücrelerde neden eksik, tutarsız veya geç çıktı ürettiğini inceler. İçeriği yeniden üretmez. |
| `/ecu:check-generated-layout <question>` | Yalnızca sağlanan kayıtlardan aynı seviye düzeninin tekrar üretilebilirliğini ve gerekli çıkışlara erişilip erişilemediğini ayrı ayrı inceler. Üreticiyi yeniden çalıştırmaz. |
| `/ecu:trace-animation <question>` | Yalnızca sağlanan grafiklere ve poz kayıtlarına dayanarak animasyon montajı oynatılırken ilgili kemiklerin neden hareket etmediğini inceler. Editöre sorgu göndermez ve grafikleri dışa aktarmaz. |
| `/ecu:inspect-material-shaders <question>` | Yalnızca sağladığınız kayıtlardan materyal atamalarını, geçersiz kılınan parametre değerlerini ve grafikteki bağlantıları inceler. Gölgelendirici istatistiklerini ve ölçülen GPU süresini ayrı ayrı değerlendirir. Editörü ve önizlemeyi değiştirmez. |
| `/ecu:trace-gameplay-ui <question>` | Oyunu veya editörü değiştirmeden UMG, Slate ve CommonUI arayüzlerinde odağı, girdi yönlendirmesini, yinelenen geri çağrıları ve yanlış görüntülenen değerleri inceler. |
| `/ecu:fab <question>` | Fab’da ürün ve satıcıları, kitaplığınızda ise varlıkları arar. Lisans türüne göre fiyatları ve uyumluluğu karşılaştırır, dosya indirmeden mevcut kayıtlara göre içe aktarma durumunu açıklar. Belirli bir içeriği içe aktarmasını isterseniz ayrıntıları gösterir ve indirmeden önce onayınızı bekler. |
| `/ecu:fix-crash <symptom or report>` | Çökme raporunu ilgili derlemeyle eşleştirir ve hatayı yeniden üretir |
| `/ecu:profile <scenario and metric>` | Tekrarlanabilir performans ölçümlerini karşılaştırır |
| `/ecu:upgrade-engine <current> to <target>` | Uyumluluğu denetler ve güvenli bir motor yükseltmesi planlar |
| `/ecu:build [--project <path>] [--target <name>] [--plugin <name>] [--mode <operation>] [--package] [--no-reopen]` | Hedefi seçip derlemeyi başlatır veya bir başlatma betiği hazırlar |
| `/ecu:validate-content <scope>` | Varlıkları mevcut C++ doğrulayıcılarıyla denetler |
| `/ecu:package-game Win64 Development [--smoke <map>]` | Oyunu arşivler ve isteğe bağlı olarak başlangıç haritasını test eder |
| `/ecu:test [filter]` | Otomasyon testlerini editörde veya grafik arayüzü olmadan çalıştırır |
| `/ecu:review [base or files]` | Değişiklikleri bağımsız olarak inceler ve bulguları önem sırasına koyar |
| `/ecu:fix-bug <what goes wrong>` | Hatayı bir testle yeniden üretir ve düzeltmeyi doğrular |
| `/ecu:refactor <what>` | Davranışı koruyarak kodu yeniden düzenler |
| `/ecu:refactor-clean [scope]` | Yalnızca kullanılmadığı doğrulanan kodu onayınızla kaldırır |

<a name="build"></a>

## Proje veya eklenti derleme

Live Coding, fonksiyon gövdelerindeki bazı değişiklikleri uygulayabilir. Başlık dosyalarını, yansıma sistemini, `Build.cs` veya `.uplugin` dosyalarını değiştirdiğinizde ya da modül veya eklenti eklediğinizde derlemeden önce editörü kapatın. Bir eklenti güncellemesini derlemeden önce `Version` ve `VersionName` alanlarını kontrol edin.

Editör kapandığında panel oturumu sona erer. Çalışmanızı kaydedin, derleme hedefini kontrol edin, editörü kendiniz kapatın ve hazırlanan betiği çalıştırın. Sonucu doğrulamak için projeyi yeniden açın. Yalnızca betiği hazırlamak derlemeyi başlatmaz.

| OS | `Saved/ECU/` |
| --- | --- |
| Windows | `ECUBuild.bat` |
| macOS | `ECUBuild.command` |
| Linux | `ECUBuild.sh` |

Terminalde çalışırken editörün kapatılması için önce onay verin. Kapalı kalmasını istiyorsanız `--no-reopen` kullanın. Örneklerdeki hedefi ve yolları projenize göre değiştirin.

| İşlev | Komut |
| --- | --- |
| Derleme yapmadan IDE proje dosyalarını yeniden oluşturma | `/ecu:build --mode regenerate` |
| Dosyaları yeniden oluşturma ve derleme | `/ecu:build --target PilotEditor --mode regenerate-build` |

### İlk açılıştan sonra mevcut derlemeyi denetleme

Bu komutu ECU deposunun yerel kopyasında ilk derlemedeki seçeneklerle çalıştırın. Durum denetimi derleme yapmaz ve `Saved/ECU/` klasörüne yazmaz. Sonuç `stale` ise artımlı derleme yapmadan önce değişiklikleri inceleyin.

```sh
node scripts/build-project.mjs --project "C:/Projects/Pilot" --status
```

### Paketleme

Varsayılan eklenti paketi kaynak kodunu içerir. İkinci komut, kullandığınız masaüstü platformu için önceden derlenmiş bir paket hazırlar. Paketi aynı motor derlemesini kullanan yeni bir projede test edin. Paketin tamamını koruyun. Genel başlık dosyaları ve modül kuralları için `Source/` klasörü, bağlayıcının girdi dosyaları için `Intermediate/` klasörü gereklidir.

```text
/ecu:build --plugin OrbitCheck --package
/ecu:build --plugin OrbitCheck --package --binary-only
```

Oyun paketleme ayrı bir işlemdir. Örnekteki haritayı kendi başlangıç haritanızla değiştirin.

```text
/ecu:package-game Win64 Development --smoke /Game/Maps/Entry
```

[UE 5.9](../../COMPATIBILITY.md#repeat-the-unreal-check) · [--binary-only](../../skills/unreal-standards/references/plugin-packaging.md#binary-only-distribution)

<a name="agents"></a>

## Ajanlar ve Unreal Engine kuralları

| ECU | İşlev |
| --- | --- |
| `ecu:ue-planner` | Modülleri, sorumlulukları ve testleri planlar |
| `ecu:ue-test-writer` | Uygulama kodundan önce otomasyon testlerini yazar |
| `ecu:ue-build-resolver` | Derleme hatalarını en az değişiklikle giderir |
| `ecu:ue-cpp-reviewer` | C++ kodunu değiştirmeden bağımsız bir inceleme yapar |

Taşınabilir becerileri kullanan istemciler her rol için bir kılavuz alır. Ortak `unreal-standards` ve `unreal-mcp` becerileri kuralları ve editör entegrasyonunu açıklar. Oynanış kodunu C++ ile yazın, Python dilini yalnızca editörde kullanın ve simgeleri yeniden adlandırırken Blueprint başvurularını koruyun.

<a name="hooks"></a>

## Kancalar ve güvenlik

Güvendiğiniz kancalar oturum bağlamını denetler, otomatik oluşturulan dosyaları ve motor klasörlerini korur, ayrıca `clang-format` ile C++ kodunu biçimlendirebilir. Taşınabilir beceriler varsayılan olarak kanca içermez. İstemciye özgü entegrasyonları etkinleştirmeden önce inceleyin.

Yedek alın. Windows x64 üzerinde kaynak kodu bulunan tek bir eklentiyi kurtarırken planın yalnızca o eklentiyi kapsadığını doğrulayın. Derleme hedefini temizlemek diğer modülleri etkileyebilir. Bu işlemi hızlandırmak için projenin `Binaries`, `Intermediate` veya `Saved` klasörlerini asla silmeyin.

[İsteğe bağlı kancalar (hooks)](../installation.md#native-client-matrix) · [Win64 x64](../troubleshooting.md#recover-one-plugin-on-windows-x64)

<a name="settings"></a>

## Ayarlar ve araçlar

| ECU | İşlev |
| --- | --- |
| `UE_ENGINE_DIR` | `Engine/` klasörünü içeren motor kök dizini |
| `ECU_IN_EDITOR=1` / `0` | Editörün otomatik algılanması yerine çalışma modunu elle belirleme |
| `ECU_OFFLINE=1` | Uzaktan güncelleme denetimlerini kapatma |

Başlatma betiğini hazırlamadan önce depo kök dizininde derleme planını önizleyin. Eklenti iskeleti oluşturma, sürüm denetimi, modül analizi ve arayüzsüz testler için betik listesine bakın.

```sh
node scripts/build-project.mjs --project "C:/Projects/Pilot"
```

[Betikler](../../README.md#helper-scripts) · [Uyumluluk](../../COMPATIBILITY.md)

<a name="troubleshooting"></a>

## Sorun giderme

Beceriler görünmüyorsa kurulum kapsamını kontrol edin, istemciyi yeniden başlatın ve kancalara çalışma izni verildiğini doğrulayın. MCP sunucusuna erişilemiyorsa editörü, eklentileri ve yapılandırmayı kontrol edin. Editörü yeniden başlattıktan sonra tekrar bağlanın. Onay bekleniyorsa yeniden denemeden önce istenen işlemi dikkatle inceleyin.

[Sorun giderme kılavuzu](../troubleshooting.md) · [Unreal MCP](../../README.md#connect-the-unreal-mcp)

<a name="faq"></a>

## Sık sorulan sorular

**ECU Blueprint oluşturur mu?**

Evet. `/ecu:blueprint` varsayılan olarak mevcut Blueprint’leri salt okunur inceler. Tek bir Actor Blueprint oluşturmak veya mevcut bir Actor Blueprint’te tek kapsamlı düzenleme yapmak için her işlemi ayrı ayrı ve açıkça istemeniz, önizlemeyi incelemeniz ve işlemi onaylamanız gerekir. ECU, `BP_` ile başlayan onaylı adı aynen kullanır. Proje içeriğinde mevcut ve yazılabilir bir alt klasör seçildiğini ve adın boşta olduğunu doğrular. Mevcut varlıkların üzerine yazmaz. Oynanış mantığı için varsayılan dil C++’tır. ECU mevcut başvuruları korur ve Blueprint’lere yeni C++ arayüzleri sunmaz.

**Grok Build için hangi hedefi seçmeliyim?**

Grok Build editörü veya Cursor için `cursor`, terminal için `grok` kullanın.

**Derleme sonuçları nerede saklanır?**

Bir sonraki oturum girdileri ve çıktıları doğrulayana kadar `Saved/ECU/BuildResult.json` dosyasını saklayın. Varsayılan derleme önizlemesi sonuç dosyası veya başlatma betiği oluşturmaz.

<a name="contribute"></a>

## Katkı ve destek

Çeviri düzeltmelerini `dev` dalına gönderin. Komutları ve tanımlayıcıları değiştirmeyin. Kullandığınız istemciyi ve test ettiğiniz adımları belirtin. Raporlardan özel dosya yollarını ve proje verilerini çıkarın. Güvenlik açıklarını gizli olarak bildirin.

[Katkıda bulunun](../../CONTRIBUTING.md#your-first-pull-request) · [Güvenlik açığı bildirin](../../SECURITY.md) · [GitHub Issues](https://github.com/mrbusysky/ecu/issues/new/choose)

MIT lisanslı bağımsız bir projedir. Epic Games veya Anthropic ile bağlantısı yoktur. [MIT](../../LICENSE)
