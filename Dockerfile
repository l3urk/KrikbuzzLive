FROM node:24-bookworm-slim
WORKDIR /app
COPY package*.json ./
COPY backend/package.json backend/
COPY frontend/package.json frontend/
RUN npm ci --no-audit --no-fund
COPY --chown=node:node . .
RUN chown -R node:node /app/node_modules /app/frontend
USER node
CMD ["npm","start","-w","backend"]
