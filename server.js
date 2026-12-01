const http = require("http");
const fs = require("fs");
const path = require("path");

const root = __dirname;
const port = Number(process.env.PORT || 3000);
const ordersFile = path.join(root, "orders.json");

const mimeTypes = {
    ".html": "text/html; charset=utf-8",
    ".css": "text/css; charset=utf-8",
    ".js": "text/javascript; charset=utf-8",
    ".json": "application/json; charset=utf-8",
    ".svg": "image/svg+xml",
    ".png": "image/png",
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".webp": "image/webp"
};

function sendJson(response, status, payload) {
    response.writeHead(status, { "Content-Type": "application/json; charset=utf-8" });
    response.end(JSON.stringify(payload));
}

function readOrders() {
    if (!fs.existsSync(ordersFile)) return [];
    try {
        return JSON.parse(fs.readFileSync(ordersFile, "utf8"));
    } catch {
        return [];
    }
}

const server = http.createServer((request, response) => {
    if (request.method === "POST" && request.url === "/api/orders") {
        let body = "";
        request.on("data", chunk => {
            body += chunk;
            if (body.length > 1_000_000) request.destroy();
        });
        request.on("end", () => {
            try {
                const order = JSON.parse(body);
                if (!order.customer?.name || !order.customer?.phone || !order.customer?.address) {
                    sendJson(response, 400, { error: "Name, phone and delivery address are required." });
                    return;
                }

                const orders = readOrders();
                const savedOrder = {
                    id: `TAFA-${Date.now().toString().slice(-8)}`,
                    customer: order.customer,
                    items: Array.isArray(order.items) ? order.items : [],
                    total: Number(order.total || 0),
                    createdAt: new Date().toISOString()
                };
                orders.push(savedOrder);
                fs.writeFileSync(ordersFile, JSON.stringify(orders, null, 2));
                sendJson(response, 201, savedOrder);
            } catch {
                sendJson(response, 400, { error: "Invalid order data." });
            }
        });
        return;
    }

    if (request.method === "GET" && request.url === "/api/orders") {
        sendJson(response, 200, readOrders());
        return;
    }

    const requestedPath = request.url === "/" ? "/index.html" : decodeURIComponent(request.url.split("?")[0]);
    const filePath = path.resolve(root, `.${requestedPath}`);
    if (!filePath.startsWith(root)) {
        sendJson(response, 403, { error: "Forbidden" });
        return;
    }

    fs.readFile(filePath, (error, data) => {
        if (error) {
            sendJson(response, 404, { error: "Not found" });
            return;
        }
        const contentType = mimeTypes[path.extname(filePath).toLower()] || "application/octet-stream";
        response.writeHead(200, { "Content-Type": contentType });
        response.end(data);
    });
});

server.listen(port, () => {
    console.log(`TAFA store running at http://localhost:${port}`);
});
