# SMS Sender Simulator

A local stand-in for the SMS sender API, for integration testing. It does not send any SMS, it only validates the request and returns the same status codes as the real service.

## Quick start

1. Pull the image:

   ```bash
   docker pull ghcr.io/mishoshalamberidze/sms-sender-v3-simulator:latest
   ```

2. Run it:

   ```bash
   docker run -d --name sms-sim -p 8090:8090 ghcr.io/mishoshalamberidze/sms-sender-v3-simulator:latest
   ```

3. Check it is up:

   ```bash
   curl http://localhost:8090/health
   ```

   Expected: `{"status":"ok"}`

The endpoint is now available at `http://localhost:8090/send-sms`.

If port 8090 is taken, map another one, e.g. `-p 9000:8090`, and use `http://localhost:9000/send-sms`.

Stop and remove:

```bash
docker rm -f sms-sim
```

Update to the latest version:

```bash
docker pull ghcr.io/mishoshalamberidze/sms-sender-v3-simulator:latest
docker rm -f sms-sim
docker run -d --name sms-sim -p 8090:8090 ghcr.io/mishoshalamberidze/sms-sender-v3-simulator:latest
```

### Build from source (optional)

```bash
git clone https://github.com/MishoShalamberidze/sms-sender-v3-simulator.git
cd sms-sender-v3-simulator
docker build -t sms-sender-simulator .
docker run -d --name sms-sim -p 8090:8090 sms-sender-simulator
```

## Configuration

| Env variable | Default | Meaning |
|---|---|---|
| `AUTH_TOKEN` | `simulator-test-token` | Expected `Authorization` header value |
| `CHANNEL` | `asseco` | Expected `Channel` header value |
| `PORT` | `8090` | Port the server listens on inside the container |

Example: `docker run -p 8090:8090 -e AUTH_TOKEN=my-token sms-sender-simulator`

## Request

`POST /send-sms`

Headers:

```
Authorization: simulator-test-token
Channel: asseco
Content-Type: application/json
```

Body:

```json
{
  "data": {
    "product_id": "20",
    "message_code": "verification_code",
    "client_address": "599020136",
    "arguments": {
      "text": "test message"
    }
  }
}
```

Example:

```bash
curl -X POST http://localhost:8090/send-sms \
  -H "Authorization: simulator-test-token" \
  -H "Channel: asseco" \
  -H "Content-Type: application/json" \
  -d '{"data":{"product_id":"20","message_code":"verification_code","client_address":"599020136","arguments":{"text":"test message"}}}'
```

## Responses

| Status | When | Body |
|---|---|---|
| 200 | Headers and body are valid | `{"success":true,"message":"SMS sent successfully","message_id":"<uuid>"}` |
| 400 | Body is not valid JSON or a field is missing or invalid | `{"success":false,"error":"Bad request","details":["..."]}` |
| 401 | `Authorization` or `Channel` header is missing or wrong | `{"success":false,"error":"Unauthorized"}` |

Validation rules:

- `data.product_id` and `data.message_code` are required (any value is accepted).
- `data.arguments` must be a non-empty object; its keys depend on the message template.
- `data.client_address` must be 9 digits starting with 5 (e.g. `599020136`).

`details` lists every field that failed validation.

## Logs

```bash
docker logs -f sms-sim
```
