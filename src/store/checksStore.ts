import { CheckRecord, CheckStatus, ValidationIssue, ValidationSummary } from "../domain/types";

export interface ChecksStore{
    create(id: string, filename: string): CheckRecord;
    getById(id: string): CheckRecord | undefined;
    complete(
        id: string, 
        status: Exclude<CheckStatus, "pending">,
        summary: ValidationSummary,
        issues: ValidationIssue[]
    ): CheckRecord | undefined;
}

export function createInMemoryChecksStore(): ChecksStore{
    const checks = new Map<string, CheckRecord>();

    return{
        create(id: string, filename: string): CheckRecord{
            const record: CheckRecord = {
                id, 
                filename,
                status: "pending",
                createdAt: new Date().toISOString(),
                issues:[],
            };
            checks.set(id, record);
            return record;
        },

        getById(id: string): CheckRecord |undefined{
            return checks.get(id);
        },

        complete(id, status, summary, issues): CheckRecord | undefined{
            const existing = checks.get(id);
            if(!existing){
                return undefined;
            }

            const updated: CheckRecord = {
                ...existing,
                status,
                completedAt: new Date().toISOString(),
                summary,
                issues,
            };
            checks.set(id, updated);
            return updated;
        },
    };
}