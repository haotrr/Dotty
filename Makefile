.PHONY: dev build server client

dev:
	@trap 'kill 0' INT; \
	(cd server && go run ./...) & \
	(cd client && npm run dev) & \
	wait

build:
	cd server && go build -o ../bin/dotty ./...
	cd client && npm run build

server:
	cd server && go run ./...

client:
	cd client && npm run dev
