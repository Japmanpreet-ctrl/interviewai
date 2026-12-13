FROM node:22-alpine
RUN apk add --no-cache docker-cli
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev
COPY . .
RUN mkdir -p /runner-workspace && chown -R node:node /app /runner-workspace
ENV NODE_ENV=production
EXPOSE 6000
USER node
CMD ["node", "index.js"]
