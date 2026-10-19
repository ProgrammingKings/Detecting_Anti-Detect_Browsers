FROM node:22-alpine
WORKDIR /app
COPY package.json ./
COPY tools ./tools
COPY web ./web
COPY detectors ./detectors
USER node
ENV LAB_HOST=0.0.0.0
ENV LAB_PORT=8765
EXPOSE 8765
CMD ["node", "tools/server.mjs"]
