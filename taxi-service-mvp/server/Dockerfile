FROM node:18-alpine

WORKDIR /app

# Копируем package.json и устанавливаем зависимости
COPY package*.json ./
RUN npm install --include=dev  # Устанавливаем все зависимости, включая dev

# Копируем исходный код
COPY . .

# Создаем пользователя без привилегий для безопасности
RUN addgroup -g 1001 -S nodejs && \
    adduser -S nodejs -u 1001 && \
    chown -R nodejs:nodejs /app
USER nodejs

# Открываем порт
EXPOSE 5000

# Команда запуска в режиме разработки
CMD ["npm", "run", "dev"]