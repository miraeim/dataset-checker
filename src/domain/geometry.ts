const ENGLAND_BOUNDS={
    minLon: -6.5,
    maxLon: 2.0,
    minLat: 49.8,
    maxLat: 55.9,
};

export type GeometryResult = 
|{valid: true}
|{valid: false; type: string; message: string};

function validateRing(ringText:string): GeometryResult{
    const rawPoints = ringText
        .trim()
        .split(",")
        .map((p) => p.trim())
        .filter(Boolean);

    if(rawPoints.length < 4){
        return{
            valid: false,
            type: "invalid-wkt",
            message: "Polygon ring must contain at least 4 coordinate pairs to form a closed shape",
        }
    }

    const coords: Array<[number, number]> = [];

    for(const point of rawPoints){
        const parts = point.split(/\s+/);
        if(parts.length !== 2){
            return{
                valid: false,
                type: "invalid-wkt",
                message: `Invalid coordinate pair '${point}' in WKT geometry`,
            };
        }

        const lon = Number(parts[0]);
        const lat = Number(parts[1]);

        if(!Number.isFinite(lon) || !Number.isFinite(lat)){
            return{
                valid: false,
                type: "invalid=wkt",
                message: `Non-numeric coordinate '${point}' in WKT geometry`,
            };
        }
        coords.push([lon,lat]);
    }

    const[firstLon, firstLat] = coords[0];
    const[lastLon, lastLat] = coords[coords.length -1];
    if(firstLon !== lastLon || firstLat != lastLat){
        return{
            valid: false,
            type: "invalid-wkt",
            message: "Polygon ring is not closed(first and last coords must match)",
        };
    }

    for(const [lon, lat] of coords){
        if( lon < ENGLAND_BOUNDS.minLon || lon > ENGLAND_BOUNDS.maxLon
            || lat < ENGLAND_BOUNDS.minLat || lat > ENGLAND_BOUNDS.maxLat
        ){
            return{
                valid: false,
                type:"outside-bounding-box",
                message: `Coordinate(${lon}, ${lat}) lies outside England's bounding box (lon -6.5 to 2.0, lat 49.8 to 55.9)`,
            };
        }
    }
    return {valid: true};
}

export function validateWktGeom(rawWkt: string): GeometryResult{
    const trimmed = rawWkt.trim();

    //match the Polygon
    const polygonMatch = /^POLYGON\s*\(\((.+)\)\)$/i.exec(trimmed);
    if(polygonMatch){
        const rings = polygonMatch[1].split(/\)\s*,\s*\(/);
        for(const ring of rings){
            const result = validateRing(ring);
            if(!result.valid){
                return result;
            }
        }
        return {valid: true};
    }

    //match multi-polygon
    const multiPolygonMatch =  /^MULTIPOLYGON\s*\(\(\((.+)\)\)\)$/i.exec(trimmed);
    if(multiPolygonMatch){
        const polygons = multiPolygonMatch[1].split(/\)\)\s*,\s*\(\(/);
        for(const poly of polygons){
            const rings = poly.split(/\)\s*,\s\(/);
            for(const ring of rings){
                const result = validateRing(ring);
                if(!result.valid) return result;
            }
        }
        return {valid:true};
    }
    return{
        valid: false,
        type: "invalid-wkt",
        message: "Geometry must be a valid WKT POLYGON or MULTIPOLYGON",
    };
}