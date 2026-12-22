FROM node:20-alpine

WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci --omit=dev

COPY server.js sessoes.js maquinaEstados.js whatsapp.js carregarCatalogo.js validacaoCatalogo.js ./
COPY catalogo ./catalogo

RUN addgroup -S app && adduser -S app -G app
USER app

EXPOSE 3000

CMD ["node", "server.js"]
