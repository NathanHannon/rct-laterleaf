# ===== Stage 1: Build =====
FROM node:22-slim AS builder

WORKDIR /app

COPY package*.json ./
RUN npm ci

COPY . .

# VITE_ vars are embedded at build time — pass them as Docker build args
ARG VITE_API_BASE_URL
ARG VITE_API_URL_VERSION
ARG VITE_CLERK_PUBLISHABLE_KEY
ARG VITE_REVENUECAT_WEB_API_KEY
ARG VITE_REVENUECAT_PRO_ENTITLEMENT_ID
ARG VITE_TURNSTILE_SITE_KEY
ARG VITE_PUBLIC_POSTHOG_KEY
ARG VITE_PUBLIC_POSTHOG_HOST
ARG VITE_MCP_SKILL_URL
ARG VITE_NEWSLETTER_INBOX_ENABLED

ENV VITE_API_BASE_URL=$VITE_API_BASE_URL
ENV VITE_API_URL_VERSION=$VITE_API_URL_VERSION
ENV VITE_CLERK_PUBLISHABLE_KEY=$VITE_CLERK_PUBLISHABLE_KEY
ENV VITE_REVENUECAT_WEB_API_KEY=$VITE_REVENUECAT_WEB_API_KEY
ENV VITE_REVENUECAT_PRO_ENTITLEMENT_ID=$VITE_REVENUECAT_PRO_ENTITLEMENT_ID
ENV VITE_TURNSTILE_SITE_KEY=$VITE_TURNSTILE_SITE_KEY
ENV VITE_PUBLIC_POSTHOG_KEY=$VITE_PUBLIC_POSTHOG_KEY
ENV VITE_PUBLIC_POSTHOG_HOST=$VITE_PUBLIC_POSTHOG_HOST
ENV VITE_MCP_SKILL_URL=$VITE_MCP_SKILL_URL
ENV VITE_NEWSLETTER_INBOX_ENABLED=$VITE_NEWSLETTER_INBOX_ENABLED

RUN npm run build

# ===== Stage 2: Serve =====
FROM nginx:alpine

# Copy built Vite output
COPY --from=builder /app/dist /usr/share/nginx/html

# nginx:alpine runs envsubst on /etc/nginx/templates/*.template at startup
COPY nginx.conf.template /etc/nginx/templates/default.conf.template

# Default backend URL for standalone Docker / docker-compose.
# On App Platform with route-based splitting, /api is routed before reaching nginx.
ENV BACKEND_URL=http://backend:3000

EXPOSE 80

HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
  CMD wget -q -O /dev/null http://127.0.0.1:80/ || exit 1
