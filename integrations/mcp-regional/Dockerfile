FROM node:24-alpine
WORKDIR /app
COPY --chown=node:node *.mjs index.json ./
USER node
ENV NODE_ENV=production PORT=7860
EXPOSE 7860
CMD ["node","server.mjs"]
