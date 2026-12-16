"use strict";
var __awaiter = (this && this.__awaiter) || function (thisArg, _arguments, P, generator) {
    function adopt(value) { return value instanceof P ? value : new P(function (resolve) { resolve(value); }); }
    return new (P || (P = Promise))(function (resolve, reject) {
        function fulfilled(value) { try { step(generator.next(value)); } catch (e) { reject(e); } }
        function rejected(value) { try { step(generator["throw"](value)); } catch (e) { reject(e); } }
        function step(result) { result.done ? resolve(result.value) : adopt(result.value).then(fulfilled, rejected); }
        step((generator = generator.apply(thisArg, _arguments || [])).next());
    });
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.FirebaseObjectStorage = void 0;
const crypto_1 = require("crypto");
const storage_1 = require("firebase-admin/storage");
const object_metadata_1 = require("./object-metadata");
class FirebaseObjectStorage {
    constructor(bucket) {
        this.bucket = bucket;
    }
    put(data, path, contentType, duration) {
        return __awaiter(this, void 0, void 0, function* () {
            var _a;
            const file = this.bucket.file(path);
            const emulatorHost = (_a = process.env.FIREBASE_STORAGE_EMULATOR_HOST) === null || _a === void 0 ? void 0 : _a.trim();
            const emulatorToken = emulatorHost ? (0, crypto_1.randomUUID)() : undefined;
            yield file.save(data, Object.assign({ contentType: contentType, private: true }, (emulatorToken && {
                metadata: {
                    metadata: {
                        firebaseStorageDownloadTokens: emulatorToken,
                    },
                },
            })));
            // Workaround for Firebase Storage Emulator returning 403 ("No READ permission") on Admin SDK getDownloadURL().
            // See: https://github.com/firebase/firebase-admin-node/issues/2344
            const downloadUrl = emulatorHost
                ? this.getEmulatorDownloadUrl(emulatorHost, path, emulatorToken)
                : yield (0, storage_1.getDownloadURL)(file);
            const metadataResponse = yield file.getMetadata();
            const fileMetadata = metadataResponse[0];
            const name = path.split("/").pop();
            return new object_metadata_1.ObjectMetadata({
                name: name,
                path: path,
                downloadUrl: downloadUrl,
                contentType: fileMetadata.contentType,
                size: Number(fileMetadata.size),
                duration: duration,
            });
        });
    }
    getEmulatorDownloadUrl(emulatorHost, path, token) {
        const baseUrl = /^https?:\/\//i.test(emulatorHost)
            ? emulatorHost.replace(/\/+$/, "")
            : `http://${emulatorHost}`;
        return `${baseUrl}/v0/b/${encodeURIComponent(this.bucket.name)}/o/${encodeURIComponent(path)}?alt=media&token=${token}`;
    }
    deleteFiles(prefix) {
        return __awaiter(this, void 0, void 0, function* () {
            if (prefix == "") {
                return;
            }
            return this.bucket.deleteFiles({ prefix: prefix, force: true });
        });
    }
}
exports.FirebaseObjectStorage = FirebaseObjectStorage;
