import { Router } from "express";
import multer from "multer";
import { CheckQueue } from "../queue/checkWorker";
import { ChecksStore } from "../store/checksStore";

const upload = multer({storage: multer.memoryStorage()});

export function createWebRouter(store: ChecksStore, queue: CheckQueue): Router{
    const router = Router();

    //page upload
    router.get("/", (_req, res) =>{
        res.render("upload.njk", {errorMessage: null});
    });

    //brower form upload and redirect to results page
    router.post("/upload", upload.single("file"), (req,res)=>{
        if(!req.file){
            return res.status(400).render("upload.njk", {
                errorMessage: "Select a conservation-area CSV file to upload",
            });
        }
        const id = crypto.randomUUID();
        store.create(id, req.file.originalname);
        queue.enqueue(id, req.file.buffer.toString("utf-8"));

        return res.redirect(`/checks/${id}/results`);
    });

    //results page
    router.get("/checks/:id/results", (req, res)=>{
        const record = store.getById(req.params.id);
        if(!record){
            return res.status(404).render("results.njk", {notFound: true});
        }

        const errors = record.issues.filter((i)=>i.severity === "error");
        const warnings = record.issues.filter((i)=> i.severity === "warning");

        return res.render("results.njk",{
            notFound: false,
            check: record,
            errors,
            warnings,
        });
    });
    return router;
}