package-install:
	npm ci

package-update:
	npm install

dev:
	npm run dev

start-local: dev

build:
	npm run build

start-build: build
	npm start

css-build:
	npm run css:build

css-watch:
	npm run css:watch

js-build:
	npm run js:build

js-watch:
	npm run js:watch

catalogs:
	npm run catalogs

migrate:
	npm run migrate -- all

typecheck:
	npm run typecheck

test:
	npm test
