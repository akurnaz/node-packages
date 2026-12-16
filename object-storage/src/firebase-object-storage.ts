import { Bucket } from '@google-cloud/storage';
import { randomUUID } from "crypto";
import { getDownloadURL } from "firebase-admin/storage";
import { ObjectMetadata } from "./object-metadata";

export class FirebaseObjectStorage {
    private readonly bucket: Bucket;

    constructor(bucket: Bucket) {
        this.bucket = bucket;
    }

    public async put(data: Buffer, path: string, contentType: string, duration?: number): Promise<ObjectMetadata> {
        const file = this.bucket.file(path);
        const emulatorHost = process.env.FIREBASE_STORAGE_EMULATOR_HOST?.trim();
        const emulatorToken = emulatorHost ? randomUUID() : undefined;

        await file.save(data, {
            contentType: contentType,
            private: true,
            ...(emulatorToken && {
                metadata: {
                    metadata: {
                        firebaseStorageDownloadTokens: emulatorToken,
                    },
                },
            }),
        });

        // Workaround for Firebase Storage Emulator returning 403 ("No READ permission") on Admin SDK getDownloadURL().
        // See: https://github.com/firebase/firebase-admin-node/issues/2344
        const downloadUrl = emulatorHost
            ? this.getEmulatorDownloadUrl(emulatorHost, path, emulatorToken!)
            : await getDownloadURL(file);

        const metadataResponse = await file.getMetadata();
        const fileMetadata = metadataResponse[0];
        const name = path.split("/").pop()!;

        return new ObjectMetadata({
            name: name,
            path: path,
            downloadUrl: downloadUrl,
            contentType: fileMetadata.contentType!,
            size: Number(fileMetadata.size),
            duration: duration,
        });
    }

    private getEmulatorDownloadUrl(emulatorHost: string, path: string, token: string): string {
        const baseUrl = /^https?:\/\//i.test(emulatorHost)
            ? emulatorHost.replace(/\/+$/, "")
            : `http://${emulatorHost}`;

        return `${baseUrl}/v0/b/${encodeURIComponent(this.bucket.name)}/o/${encodeURIComponent(path)}?alt=media&token=${token}`;
    }

    public async deleteFiles(prefix: string): Promise<void> {
        if (prefix == "") {
            return;
        }

        return this.bucket.deleteFiles({ prefix: prefix, force: true });
    }
}
