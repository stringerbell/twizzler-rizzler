PORT ?= 8642

.PHONY: serve test

# Play the game: make serve, then open http://localhost:8642
serve:
	python3 -m http.server $(PORT) --bind 127.0.0.1

# Run the unit tests
test:
	node --test "tests/*.test.js"
