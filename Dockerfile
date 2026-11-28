# The React app, built in one stage and served by nginx in a second.
# Only the small nginx stage ends up in the final image; Node and the
# node_modules folder are left behind in the build stage.

# Stage 1: build the static files
FROM node:24-alpine AS build
WORKDIR /app
# Copy the dependency list first so Docker can reuse this layer
# when only the source code changes.
COPY package.json package-lock.json ./
RUN npm ci
COPY tsconfig.json ./
COPY public ./public
COPY src ./src
RUN npm run build

# Stage 2: serve them
FROM nginx:1.27-alpine
COPY docker/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/build /usr/share/nginx/html
EXPOSE 80
HEALTHCHECK --interval=10s --timeout=3s --start-period=5s \
  CMD wget -qO- http://127.0.0.1/healthz || exit 1
