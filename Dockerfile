FROM node:18-bullseye

ENV DEBIAN_FRONTEND=noninteractive
ENV NODE_ENV=production
ENV PORT=3000

# Instalar LibreOffice e ferramentas necessárias
RUN apt-get update && apt-get install -y --no-install-recommends \
    libreoffice \
    libreoffice-writer \
    fonts-dejavu-core \
    poppler-utils \
    ca-certificates \
    wget \
    unzip \
  && apt-get clean \
  && rm -rf /var/lib/apt/lists/*

WORKDIR /usr/src/app

# Copiar package.json primeiro para cache de camadas se existir
COPY package*.json . 2>/dev/null || true

RUN if [ -f package.json ]; then npm install --production; fi

COPY . .

RUN mkdir -p uploads/templates uploads/gerados

EXPOSE ${PORT}

CMD ["node", "backend/server.js"]
