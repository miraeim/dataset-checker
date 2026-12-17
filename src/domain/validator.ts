import {parse} from "csv-parse/sync";
import { validateWktGeom } from "./geometry";
import { ValidationIssue, ValidationSummary } from "./types";

const REQUIRED_COLUMNS = ["reference", "name", "organisation", "geometry"] as const;
const OPTIONAL_COLUMNS = ["start-date", "end-date", "documentation-url"] as const;
const ALLOWED_COLUMNS = new Set<string>([...REQUIRED_COLUMNS, ...OPTIONAL_COLUMNS]);

export interface CsvValidationResult{
    failed: boolean;
    summary: ValidationSummary;
    issues: ValidationIssue[];
}

function isValidIsoDate(value: string): boolean{
    if(!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
    
    const [yearStr, monthStr, dayStr] = value.split("-");
    const year = Number(yearStr);
    const month = Number(monthStr);
    const day = Number(dayStr);

    //date.UTC to verify real calendar dates
    const date = new Date(Date.UTC(year, month -1, day));
    return(
        date.getUTCFullYear() === year &&
        date.getUTCMonth() === month - 1 &&
        date.getUTCDate() === day
    );
}

    function isValidHttpUrl(value: string): boolean{
        try{
            const parsed = new URL(value);
            return parsed.protocol === "http:" || parsed.protocol === "https:";
        }catch{
            return false;
        }
    }

    export function validateConservationAreasCsv(csvContent: string): CsvValidationResult{
        const issues : ValidationIssue[] = [];

        //parse raw rows first to inspect exact header names on row 1
        let rawMatrix: string[][];
        try{
            rawMatrix = parse(csvContent,{
                skip_empty_lines: true,
                relax_column_count: true,
                bom: true,
            });
        }catch(err){
            const msg = err instanceof Error? err.message : "Malformed CSV file";
            issues.push({
                row:1, 
                field:"file",
                type:"invalid-csv",
                severity:"error",
                message:`Unable to parse CSV file: ${msg}`,
            });
            return{
                failed:true,
                summary:{ totalRows: 0, validRows: 0, errorCount: 1, warningCount: 0},
                issues,
            };
        }

        if(rawMatrix.length === 0){
            issues.push({
                row: 1, 
                field: "file",
                type: "empty-file",
                severity: "error",
                message: "Uploaded CSV file is empty",
            });
            return{
                failed: true,
                summary: {totalRows: 0, validRows: 0, errorCount: 1, warningCount: 0},
                issues,
            };
        }

        const headers = rawMatrix[0].map((h) => h.trim());

        //required headers check, any missing, file is void 
        const missingRequired = REQUIRED_COLUMNS.filter((col) => !headers.includes(col));
        for(const col of missingRequired){
            issues.push({
                row:1,
                field: col,
                type: "missing-required-column",
                severity: "error",
                message: `Required column '${col}' is missing from the CSV header`,
            });
        }

        if (missingRequired.length > 0) {
            return {
            failed: true,
            summary: {
                totalRows: Math.max(0, rawMatrix.length - 1),
                validRows: 0,
                errorCount: issues.length,
                warningCount: 0,
            },
            issues,
            };
        }

        //checking for unknown columns(reported as warnings, not errors)
        for(const col of headers){
            if(col && !ALLOWED_COLUMNS.has(col)){
                issues.push({
                    row: 1,
                    field: col,
                    type: "unknown-column",
                    severity: "warning",
                    message: `Column '${col}' is not part of the conservation-area specification`
                });
            }
        }

        //validate each data row
        const seenReferences = new Set<string>();
        const dataRows = rawMatrix.slice(1);
        let rowsWithErrors = 0;

        dataRows.forEach((cells, index)=>{
            const rowNumber = index + 2;
            const rowIssuesBefore = issues.length;

            const record: Record<string, string> = {};
            headers.forEach((header, colIndex) =>{
                record[header] = (cells[colIndex]?? "").trim();
            });

            //reference is required
            const reference = record["reference"] ?? "";
            if(!reference){
                issues.push({
                    row: rowNumber,
                    field: "reference",
                    type:"required",
                    severity: "error",
                    message:"reference is required and must not be empty",
                });
            } else if(seenReferences.has(reference)){
                issues.push({
                    row:rowNumber,
                    field:"reference",
                    type:"duplicate",
                    severity: "error",
                    message: `Duplicate reference '${reference}' found in file`
                });
            }
            else{
                seenReferences.add(reference);
            }

            //name is required
                const name = record["name"] ?? "";
                if (!name) {
                    issues.push({
                        row: rowNumber,
                        field: "name",
                        type: "required",
                        severity: "error",
                        message: "name is required and must not be empty",
                    });
                }
            
            //organisation is required
            const organisation = record["organisation"] ?? "";
            if(!organisation){
                issues.push({
                    row: rowNumber,
                    field: "organisation",
                    type: "required",
                    severity: "error",
                    message: "organisation is required and cannot be empty",
                });
            }else if(!/^local-authority:[A-Za-z0-9_-]+$/.test(organisation)){
                issues.push({
                    row:rowNumber,
                    field:"organisation",
                    type:"invalid-format",
                    severity:"error",
                    //message:`organisation '${organisation}' must match local-authority: <CODE> (e.g. local-authority:DEMO)`,
                    message: `organisation '${organisation}' must be in the format local-authority:<CODE>, for example local-authority:DEMO`,
                });
            }

            //geometry is required
            const geometry = record["geometry"] ?? "";
            if(!geometry){
                issues.push({
                    row: rowNumber,
                    field: "geometry",
                    type: "required",
                    severity: "error",
                    message: "geometry is required and must not be empty",
                });
            }else{
                const geoResult = validateWktGeom(geometry);
                if(!geoResult.valid){
                    issues.push({
                        row: rowNumber,
                        field: "geometry",
                        type: geoResult.type,
                        severity: "error",
                        message: geoResult.message,
                    });
                }
            }

            //start-date is optional
            const startDate = record["start-date"] ?? "";
            const startDateValid = !startDate || isValidIsoDate(startDate);
            if(startDate && !startDateValid){
                issues.push({
                    row: rowNumber,
                    field: "start-date",
                    type: "invalid-date",
                    severity: "error",
                    message: `start-date '${startDate}' must be a valid calendar date in YYYY-MM-DD format`,
                });
            }

            //end-date is option but must be before start-date
            const endDate = record["end-date"] ?? "";
            const endDateValid = !endDate || isValidIsoDate(endDate);
            if(endDate && !endDateValid){
                issues.push({
                    row: rowNumber,
                    field: "end-date",
                    type: "invalid-date",
                    severity: "error",
                    message: `end-date '${endDate}' must be a valid calendar date in YYYY-MM-DD format`,
                });
            }else if(startDate && endDate && startDateValid && endDateValid && endDate < startDate){
                issues.push({
                    row: rowNumber,
                    field: "end-date",
                    type: "end-date-before-start-date",
                    severity: "error",
                    message: `end-date '${endDate}' must not be before start-date '${startDate}'`,
                });
            }

            //documentation-url is optional
            const docUrl = record["documentation-url"] ?? "";
            if(docUrl && !isValidHttpUrl(docUrl)){
                issues.push({
                    row: rowNumber,
                    field: "documentation-url",
                    type: "invalid-url",
                    severity: "error",
                    message: `documentation-url '${docUrl}' must be a valid http or https URL`,
                });
            }

            if(issues.length > rowIssuesBefore){
                rowsWithErrors++;
            }
        });

        const errorCount = issues.filter((i) => i.severity === "error").length;
        const warningCount = issues.filter((i) => i.severity === "warning").length;

        return{
            failed: false,
            summary:{
                totalRows: dataRows.length,
                validRows: dataRows.length - rowsWithErrors,
                errorCount,
                warningCount,
            },
            issues,
        };
    }