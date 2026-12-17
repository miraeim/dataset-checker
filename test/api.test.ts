import path from "node:path";
import request from "supertest";
import {describe, expect, it} from "vitest";
import { createApp } from "../src/app";

describe("Checks API and Background queue", ()=>{
    it("accepts a CSV upload asynchronously and completes validation in the background", async() =>{
        const app = createApp();
        const samplePath = path.join(__dirname, "../sample-data/conservation-area-sample.csv");

        const postRes = await request(app)
        .post("/checks")
        .attach("file", samplePath);

        expect(postRes.status).toBe(202);
        expect(postRes.body.id).toBeDefined();
        expect(postRes.body.status).toBe("pending");

        await new Promise((resolve) => setImmediate(resolve));

        const getRes = await request(app).get(`/checks/${postRes.body.id}`);
        
        expect(getRes.status).toBe(200);
        expect(getRes.body.status).toBe("complete");
        expect(getRes.body.summary).toEqual({
            totalRows: 12, 
            validRows: 3, 
            errorCount: 10,
            warningCount: 1, 
        });
        expect(getRes.body.issues).toHaveLength(11);
    });

    it("returns 400 when POST /checks is called without a file", async() =>{
        const app = createApp();
        const res = await request(app).post("/checks");
        expect(res.status).toBe(400);
    });

    it("returns 404 when GET /checks:id does not exist", async() =>{
        const app = createApp();
        const res = await request(app).get("/checks/non-existent-id");
        expect(res.status).toBe(404);
    })
})