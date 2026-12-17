import express, {Express, NextFunction, Request, Response} from "express";
import nunjucks from "nunjucks";
import { createInProcessCheckQueue } from "./queue/checkWorker";
import { createApiRouter } from "./routes/apiRoutes";
import {ChecksStore, createInMemoryChecksStore} from "./store/checksStore";
import { createWebRouter } from "./routes/webRoutes";
import path from "node:path";

export function createApp(store: ChecksStore = createInMemoryChecksStore()): Express{
    const app = express();
    const queue = createInProcessCheckQueue(store);

    //nunjucks templates setup
    nunjucks.configure(path.join(__dirname, "views"),{
        autoescape:true,
        express:app,
    });

    //official govuk frontend css and assets from nodeModules
    const govukDist = path.dirname(require.resolve("govuk-frontend/package.json")) + "/dist/govuk";
    app.use("/assets", express.static(govukDist));

    app.use("/checks", createApiRouter(store, queue));
    app.use("/", createWebRouter(store, queue));

    app.use((err:Error, _req: Request, res: Response, next:NextFunction)=>{
        void next;
        res.status(500).json({error: err.message});
    })
    return app;
}