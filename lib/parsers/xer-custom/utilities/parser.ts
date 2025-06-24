// import {schemaMaps} from '../schemas/file_schemas';
// import {SchemaMap} from '../types/schema';
import {Table} from '../types/table';

type ParseResponse = {error: string; tables: null} | {error: null; tables: Table[]};

export const parse = (xer_file: string): ParseResponse => {
	// Handle null/undefined input
	if (!xer_file) {
		return {error: 'XER file content is empty or undefined', tables: null};
	}
	
	// Normalize line endings (handle Windows \r\n, Unix \n, and Mac \r)
	const normalizedContent = xer_file.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
	const fileRows: string[][] = normalizedContent
		.split('\n')
		.filter(row => row.length > 0) // Filter out empty lines
		.map((row) => row.split('\t'));

	// let activeSchema: SchemaMap | undefined = undefined;
	let activeTable: Table | undefined = undefined;
	const tables: Table[] = [];

	for (let i = 0; i < fileRows.length; i++) {
		const element = fileRows[i];
		
		// Skip if element is undefined or empty
		if (!element || element.length === 0) {
			continue;
		}

		if (element[0] === 'ERMHDR') {
			// const version = parseFloat(element[1]);
			// activeSchema = schemaMaps.find((sm) => sm.version === version);
		}

		// if (activeSchema == null) {
		// 	return {error: 'Unsupported XER version', tables: null};
		// }

		if (element[0] === '%T') {
			if (activeTable != null) {
				tables.push(activeTable);
			}
			activeTable = {name: element[1], header: [], rows: []};
		}

		if (activeTable == null) {
			continue;
		}

		if (element[0] === '%F') {
			activeTable.header = element.slice(1);
		}

		if (element[0] === '%R') {
			activeTable.rows.push(element.slice(1));
		}
	}
	
	// Don't forget to add the last table
	if (activeTable != null && activeTable.header.length > 0) {
		tables.push(activeTable);
	}

	return {error: null, tables};
};
