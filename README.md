# Fotos da Paróquia Nossa Senhora Rosa Mística

Site com uma página inicial da paróquia e um botão para cada evento. Cada evento é uma pasta do
Google Drive; ao tocar no botão, abre a página com as fotos e vídeos daquela pasta, que podem ser
baixados. As fotos continuam no Drive; a Vercel hospeda só o site e as funções que listam as pastas.

## 1. Deixar a pasta do Drive pública

1. No Google Drive, clique com o botão direito na pasta → **Compartilhar**.
2. Em "Acesso geral", escolha **Qualquer pessoa com o link** (permissão "Leitor").
3. Copie o link. O ID da pasta é o trecho depois de `/folders/`:
   `https://drive.google.com/drive/folders/`**`1AbC...xyz`**

### Como organizar as pastas

```
Pasta principal (a do DRIVE_FOLDER_ID)
├── Primeira Eucaristia Crianças 2026     ← cada pasta aqui = um EVENTO (um botão na inicial)
│   ├── Cerimônia                          ← subpastas = SESSÕES dentro da página do evento
│   ├── Meninas
│   ├── Meninos
│   └── Famílias
└── Primeira Eucaristia Adultos 2026      ← sem subpastas: fotos e vídeos aparecem todos juntos
```

- **Evento novo:** crie uma pasta na pasta principal. Ela aparece sozinha na página inicial em
  até ~5 minutos, como o primeiro botão (o evento mais recente fica no topo).
- **Ano:** se o nome da pasta tiver um ano ("... 2026"), ele vira o ano do evento; senão, usa o
  ano em que a pasta foi criada.
- **Sessões:** `cerimonia`, `meninas`, `meninos` e `familias` aparecem nessa ordem (com ou sem
  acento/maiúscula); outras subpastas vêm depois. Arquivos soltos ao lado das subpastas ficam em
  "Outras fotos".
- **Endereço do evento:** `/e/<nome-da-pasta>`, ex.: `/e/primeira-eucaristia-criancas-2026`.
  Renomear a pasta muda o endereço.

## 2. Criar a chave de API do Google

1. Acesse https://console.cloud.google.com e crie um projeto.
2. Em **APIs e serviços → Biblioteca**, ative a **Google Drive API**.
3. Em **APIs e serviços → Credenciais → Criar credenciais → Chave de API**.
4. Em "Restrições de API", restrinja a chave à **Google Drive API**.

## 3. Publicar na Vercel

1. Suba esta pasta para um repositório no GitHub e importe na Vercel
   (ou rode `npx vercel` aqui na pasta). Framework: **Other**, sem build.
2. Em **Settings → Environment Variables**, adicione:
   - `GOOGLE_API_KEY` = a chave criada no passo 2
   - `DRIVE_FOLDER_ID` = o ID da pasta do passo 1
3. Faça o deploy (ou "Redeploy", se já tinha publicado antes de criar as variáveis).

## Personalizar

- **Textos da página inicial:** `index.html`.
- **Vídeo de capa e imagem do botão de um evento:** `js/config.js` (hoje: o vídeo da Primeira
  Eucaristia das Crianças, que aparece no evento cuja pasta tem "Primeira Eucaristia" e "Crianças"
  no nome).
- **Cores:** topo do `style.css`.

## Rodar localmente

```bash
cp .env.example .env   # preencha as duas variáveis
npm run dev            # abre em http://localhost:3000
```

## Downloads

As fotos originais estão em HEIC (formato do iPhone), que muitos celulares e computadores
não abrem. Por isso o botão "Baixar" entrega a versão JPG em resolução cheia que o próprio
Drive gera. No celular ele abre o menu de compartilhar ("Salvar imagem" → vai para a galeria).
"Baixar sessão" abre a pasta daquela sessão no Drive (arquivos originais).

Os vídeos tocam no player do próprio Google Drive (que ajusta a qualidade à internet de quem
assiste); "Baixar" num vídeo abre o download do arquivo original no Drive.

## Como funciona

- `api/events.js` lista as pastas de evento (com capa e contagem); `api/event.js` lista as fotos e
  vídeos de um evento, por sessão. `api/_drive.js` tem o código comum. As respostas ficam em cache
  na Vercel por 5 minutos, então mudanças no Drive aparecem em até ~5 min.
- `index.html` + `js/home.js`: página inicial. `evento.html` + `js/evento.js`: página do evento
  (o `vercel.json` manda `/e/...` para ela).
- Miniaturas e downloads vêm direto do Drive.
