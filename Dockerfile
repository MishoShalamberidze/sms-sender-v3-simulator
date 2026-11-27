FROM node:22-alpine

WORKDIR /app
ENV NODE_ENV=production PORT=8090

COPY package.json server.js ./

USER node
EXPOSE 8090

HEALTHCHECK --interval=30s --timeout=3s CMD wget -qO- http://127.0.0.1:8090/health || exit 1

CMD ["node", "server.js"]
