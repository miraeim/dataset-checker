import express, {Express, NextFunction, Request, Response} from "express";
import { createInProcessCheckQueue } from "./queue/checkWorker";
import { createApiRouter } from "./routes/apiRoutes";
import {ChecksStore, createInMemoryChecksStore} from "./store/checksStore";

export function createApp(store: ChecksStore = createInMemoryChecksStore()): Express{
    const app = express();
    const queue = createInProcessCheckQueue(store);

    app.use("/checks", createApiRouter(store, queue));

    app.use((err:Error, _req: Request, res: Response, next:NextFunction)=>{
        void next;
        res.status(500).json({error: err.message});
    })
    return app;
}