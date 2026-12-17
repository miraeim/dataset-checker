import { validateConservationAreasCsv } from "../domain/validator";
import { ChecksStore } from "../store/checksStore";

export interface CheckQueue{
    enqueue(checkId: string, csvContent: string): void;
}

export function createInProcessCheckQueue(store: ChecksStore): CheckQueue{
    return{
        enqueue(checkId: string, csvContent: string): void {
            setImmediate(()=>{
                const result = validateConservationAreasCsv(csvContent);
                const finalStatus = result.failed ? "failed" : "complete";
                store.complete(checkId, finalStatus,result.summary, result.issues);
            });
        },
    };
}