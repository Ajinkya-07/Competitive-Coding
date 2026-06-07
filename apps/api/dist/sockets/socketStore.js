"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.setSocketServer = setSocketServer;
exports.getSocketServer = getSocketServer;
let socketServer = null;
function setSocketServer(io) {
    socketServer = io;
}
function getSocketServer() {
    if (!socketServer) {
        throw new Error("Socket server not initialized");
    }
    return socketServer;
}
