import {Router} from "express";
import multer from "multer";
import {CheckQueue} from "../queue/checkWorker";
import {ChecksStore} from "../store/checksStore";

const upload = multer({storage: multer.memoryStorage()});

export function createApiRouter(store: ChecksStore, queue: CheckQueue): Router{
    const router = Router();

    router.post("/", upload.single("file"), (req, res) => {
        if(!req.file){
            return res.status(400).json({error: "CSV file is required(field name: 'file')"});
        }
        const id = crypto.randomUUID();
        const record = store.create(id, req.file.originalname);
        const csvContent = req.file.buffer.toString("utf-8");

        //enqueue background validation so as not to block HTTP resp
        queue.enqueue(id, csvContent);

        return res.status(202).json({
            id: record.id,
            status: record.status,
        });
    });

    router.get("/:id", (req, res) =>{
        const record = store.getById(req.params.id);
        if(!record){
            return res.status(404).json({error:"Check not found"});
        }
        return res.status(200).json(record);
    });
    return router;
}