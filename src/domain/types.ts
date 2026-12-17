export type IssueSeverity = "error"|"warning";

export interface ValidationIssue{
    row: number;
    field: string;
    type: string;
    severity: IssueSeverity;
    message: string;
}

export interface ValidationSummary{
    totalRows: number;
    validRows: number;
    errorCount: number;
    warningCount: number;
}

export type CheckStatus = "pending"|"complete"|"failed";

export interface CheckRecord{
    id:string;
    filename: string;
    status: CheckStatus;
    createdAt: string;
    completedAt?: string;
    summary?: ValidationSummary;
    issues: ValidationIssue[];
}