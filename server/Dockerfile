# The database container: runs the Sequelize migrations, adds demo data to an
# empty database, then exits. The SQLite file lives in /data, which
# docker-compose.yml mounts as a named volume so it survives restarts.
FROM node:24-slim
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN mkdir -p /data
ENV DB_STORAGE=/data/gym.sqlite
VOLUME /data
CMD ["npm", "run", "db:setup"]
