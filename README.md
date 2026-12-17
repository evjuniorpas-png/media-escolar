# Média Escolar: Calcular Notas

App Android (Expo / React Native) para o aluno planejar o ano letivo: notas por bimestre, trimestre ou semestre, média anual, **quanto preciso tirar**, prazos de provas e trabalhos com lembrete, boletim em imagem e ferramentas de regra de três e porcentagem. Funciona 100% offline, sem login e sem servidor.

- **Stack:** Expo SDK ~51.0.28 · expo-router ~3.5.23 · React Native 0.74.5 (mesmas versões do projeto SambaFood)
- **Pacote Android:** `com.mediaescolar.app` · versão 1.0.0 (versionCode 1)
- **Anúncios:** `react-native-google-mobile-ads` **14.11.0** (última da série 14, compileSdk 34 — compatível com SDK 51)

## Funcionalidades

| Aba | O que faz |
|---|---|
| **Resumo** | Média geral, contagem por situação, cartão de cada matéria (média anual, período atual, situação) e os próximos 3 prazos. Atalho para o **Boletim do ano**. |
| **Matérias** | Adicionar (com sugestões rápidas), renomear e remover matérias. Tocar abre o editor da matéria. |
| Editor da matéria | Avaliações por período (nome, nota, nota máxima, peso). Modo **Média (pesos)** ou **Soma de pontos** por período. Média do período, média anual, situação e o cartão **Quanto preciso tirar** (inclui avaliações cadastradas sem nota). |
| **Prazos** | Agenda de provas/trabalhos com matéria, data, avaliação vinculada e "feito". Lembrete local na **véspera às 18:00**. A permissão de notificação só é pedida ao criar o primeiro lembrete. |
| **Ferramentas** | Regra de três (direta e inversa, com passo a passo) e porcentagem (X% de Y, aumento, desconto, variação, A é quantos % de B). |
| **Ajustes** | Sistema de períodos, média mínima, recuperação, média anual simples ou com pesos, temas de cores, "24h sem anúncios", backup (compartilhar/copiar/colar JSON), apagar dados, política de privacidade. |

Situações: **Aprovado** (média atingida ou já garantida), **Em andamento**, **Recuperação** (abaixo da média, acima da nota de corte, ou quando a média mínima ficou fora de alcance mas a recuperação não), **Reprovado**.

Os dados ficam no AsyncStorage (`mediaescolar:data`, esquema versionado `version: 1`, migração em `lib/schema.js`).

## Estrutura

```
app/                 telas (expo-router)
  (tabs)/            Resumo, Matérias, Prazos, Ferramentas, Ajustes
  materia/[id].js    editor da matéria
  prazo-form.js      novo/editar prazo
  boletim.js         boletim do ano (imagem compartilhável)
components/          UI, banner, cartões
lib/calc.js          toda a matemática (médias, quanto preciso, regra de três, %)
lib/schema.js        dados versionados, backup/importação
lib/adPolicy.js      regras de frequência dos anúncios (puras, testadas)
lib/ads.js           ⚙️ IDs e configuração de anúncios (AD_CONFIG)
lib/notifications.js lembretes locais
scripts/test-calc.js testes (node scripts/test-calc.js)
store/               ícone 512 e feature graphic para a Play Store
privacy.html         política de privacidade
```

## Rodar e testar

```bash
npm install
npm test                 # testes da matemática, backup e política de anúncios
npx expo start           # Expo Go: funciona, mas SEM anúncios (módulo nativo não existe no Expo Go)
```

Para ver os anúncios de teste é preciso um build (APK) — veja abaixo.

## Build no expo.dev (EAS)

1. Instale e entre: `npm i -g eas-cli` e `eas login` (conta **junior31415**, a mesma do SambaFood).
2. Na pasta do projeto: `eas init` (cria o projeto no expo.dev e grava o `projectId`/`owner` no app.json).
3. **APK de teste (instala direto no celular):**
   ```bash
   eas build -p android --profile preview
   ```
4. **AAB para a Google Play:**
   ```bash
   eas build -p android --profile production
   ```
   Na primeira vez, deixe o EAS gerar e guardar a keystore. Antes de cada nova versão na loja, aumente `android.versionCode` (e `version`) no app.json.

Você também pode disparar os builds pelo site expo.dev conectando o repositório do GitHub.

## Anúncios (AdMob)

### Onde trocar os IDs
Hoje o app usa **somente IDs de teste oficiais do Google**. Para publicar:

1. **App ID** → `app.json` → `plugins` → `"react-native-google-mobile-ads"` → `androidAppId` (formato `ca-app-pub-XXXXXXXXXXXXXXXX~NNNNNNNNNN`).
2. **IDs dos blocos** → `lib/ads.js` → `REAL_AD_UNIT_IDS` (banner, interstitial, rewarded, appOpen).
3. Em `lib/ads.js`, mude `USE_TEST_IDS` para `false`.
4. Gere um novo build (mudança no app.json exige build novo).

⚠️ Nunca clique nos seus anúncios reais. Para testar com IDs reais, cadastre seu celular como dispositivo de teste no AdMob.

### Criar o app no AdMob
1. Acesse <https://admob.google.com> → **Apps → Adicionar app** → Android → "O app está publicado?" **Não** (por enquanto) → nome "Média Escolar".
2. Copie o **App ID** (com `~`).
3. **Blocos de anúncios → Adicionar**: crie 4 blocos — *Banner*, *Intersticial*, *Premiado* (recompensa: "1 desbloqueio") e *Abertura do app*. Copie cada ID (com `/`).
4. **Privacidade e mensagens → GDPR**: crie a mensagem de consentimento (o app já chama o UMP via `AdsConsent` antes de carregar anúncios). Para o Brasil, as mensagens de "regulamentações estaduais dos EUA" são opcionais.
5. Depois que o app estiver na Play Store, volte ao AdMob e **vincule o app à loja** (necessário para veicular anúncios de verdade).

### app-ads.txt
O AdMob pede um arquivo `app-ads.txt` na raiz do **site do desenvolvedor** cadastrado na Play Store. Exemplo de conteúdo (troque pelo seu ID de editor):
```
google.com, pub-XXXXXXXXXXXXXXXX, DIRECT, f08c47fec0942fa0
```
Opção simples: ative o GitHub Pages num repositório `evjuniorpas-png.github.io` e coloque o `app-ads.txt` na raiz dele; use `https://evjuniorpas-png.github.io` como site na Play Console. (O GitHub Pages deste repositório publica em `/media-escolar/`, que **não** é a raiz — serve para a política de privacidade, não para o app-ads.txt.)

### Política de anúncios (todos os números em `AD_CONFIG`, `lib/ads.js`)
- **Banner adaptativo ancorado** no rodapé de Resumo, Matérias, Prazos e Ferramentas. Nunca em formulários/edição, e some com o teclado aberto.
- **Intersticial** só em pausas naturais (salvar avaliação com nota, sair da matéria após editar, resultado em Ferramentas): a cada **4** pausas, mínimo **3 min** entre eles, nenhum nos **2 primeiros minutos** da primeira sessão, no máximo **6 por dia**, e nunca com o teclado aberto (espera fechar).
- **App Open**: ao abrir/voltar ao app depois de **≥ 4 h** fora; nunca na primeira abertura; pulado se houve intersticial nos últimos 3 min; no cold start só aparece se carregar em até 6 s.
- **Premiado (opcional, "Assistir anúncio para…")**: compartilhar o Boletim do ano como imagem (1 anúncio por exportação), liberar temas de cores extras por **7 dias**, ou **24 h sem anúncios** (sem banner, intersticial e app open). Se o anúncio não carregar, o app tenta de novo uma vez e **libera a recompensa mesmo assim**.
- **Consentimento (GDPR/LGPD)**: UMP (`AdsConsent.requestInfoUpdate` + `loadAndShowConsentFormIfRequired`) antes de qualquer anúncio. Se o usuário não aceitar personalização (ou o consentimento falhar por falta de internet), o app pede só anúncios **não personalizados**. Botão "Privacidade dos anúncios" em Ajustes quando exigido.
- Classificação máxima de conteúdo dos anúncios: **PG** (público estudantil).
- Tudo é protegido por try/catch: sem internet, no Expo Go ou com a conta AdMob em revisão, o app funciona normalmente, só sem anúncios.

## Permissões Android
Apenas as necessárias: `INTERNET`, `ACCESS_NETWORK_STATE`, `WAKE_LOCK` e `AD_ID` (anúncios), `POST_NOTIFICATIONS` e `RECEIVE_BOOT_COMPLETED` (lembretes), `VIBRATE`. Armazenamento externo, microfone e sobreposição estão bloqueados em `app.json → android.blockedPermissions`.

Na Play Console, em **Conteúdo do app**, declare: *contém anúncios* = sim; *ID de publicidade* = sim (finalidade: publicidade); *Segurança dos dados*: nenhum dado pessoal coletado pelo app; o SDK do AdMob coleta ID de publicidade/dados do aparelho para anúncios. Público-alvo: se incluir menores de 13 anos, é preciso seguir a política de Famílias (anúncios certificados) — o mais simples é definir **13+**.

## Política de privacidade
`privacy.html` está na raiz do repositório. Ative **Settings → Pages → Deploy from branch → main / (root)** no GitHub e use
`https://evjuniorpas-png.github.io/media-escolar/privacy.html` na Play Console (o mesmo link está em `lib/config.js`).

## Loja
Textos prontos em `STORE_LISTING.md`. Imagens em `store/`: `icon-512.png` (ícone 512×512) e `feature-graphic-1024x500.png`. Capturas de tela: tire no celular com o APK de teste (mínimo 2).
