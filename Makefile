.PHONY: install dev build test lint format

install:
	npm ci --prefix client
	npm ci --prefix server
	python3.11 -m venv ai-service/.venv
	ai-service/.venv/bin/pip install -r ai-service/requirements-dev.txt

# Copy and configure service .env files before starting the app.
dev:
	npx concurrently -k --names client,server,ai "npm --prefix client run dev" "npm --prefix server run dev" "cd ai-service && .venv/bin/uvicorn app.main:app --host 127.0.0.1 --port 8001"

build:
	npm --prefix client run build
	npm --prefix server run lint

# Runs all small server and Python tests.
test:
	npm --prefix server test
	cd ai-service && .venv/bin/python -m unittest discover -s tests -v

lint:
	npm --prefix client run lint
	npm --prefix server run lint
	cd ai-service && .venv/bin/ruff check .

format:
	npx prettier --write "client/src/**/*.{js,jsx}" "server/**/*.{js,json}" "*.{json,md,yml,yaml}" "client/*.json" "server/*.json"
	cd ai-service && .venv/bin/ruff format .
