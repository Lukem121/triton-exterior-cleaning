FROM node:24-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
ARG NEXT_PUBLIC_DISCORD_WEBHOOK
ENV NEXT_PUBLIC_DISCORD_WEBHOOK=$NEXT_PUBLIC_DISCORD_WEBHOOK
RUN npm run build

# Runs as a normal user, not root, so it listens on 8080.
FROM nginxinc/nginx-unprivileged:stable-alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/out /usr/share/nginx/html
EXPOSE 8080
