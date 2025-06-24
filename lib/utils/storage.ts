// Storage utilities for handling large data that exceeds localStorage limits

const DB_NAME = 'eot-storage'
const DB_VERSION = 1
const STORE_NAME = 'schedule-data'

function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION)
    
    request.onerror = () => reject(request.error)
    request.onsuccess = () => resolve(request.result)
    
    request.onupgradeneeded = (event) => {
      const db = (event.target as IDBOpenDBRequest).result
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME)
      }
    }
  })
}

export async function storeInIndexedDB(key: string, data: any): Promise<void> {
  try {
    const db = await openDB()
    const transaction = db.transaction([STORE_NAME], 'readwrite')
    const store = transaction.objectStore(STORE_NAME)
    
    return new Promise((resolve, reject) => {
      const request = store.put(data, key)
      request.onerror = () => reject(request.error)
      request.onsuccess = () => resolve()
    })
  } catch (error) {
    console.error('IndexedDB storage failed:', error)
    throw error
  }
}

export async function getFromIndexedDB(key: string): Promise<any> {
  try {
    const db = await openDB()
    const transaction = db.transaction([STORE_NAME], 'readonly')
    const store = transaction.objectStore(STORE_NAME)
    
    return new Promise((resolve, reject) => {
      const request = store.get(key)
      request.onerror = () => reject(request.error)
      request.onsuccess = () => resolve(request.result)
    })
  } catch (error) {
    console.error('IndexedDB retrieval failed:', error)
    throw error
  }
}

export async function deleteFromIndexedDB(key: string): Promise<void> {
  try {
    const db = await openDB()
    const transaction = db.transaction([STORE_NAME], 'readwrite')
    const store = transaction.objectStore(STORE_NAME)
    
    return new Promise((resolve, reject) => {
      const request = store.delete(key)
      request.onerror = () => reject(request.error)
      request.onsuccess = () => resolve()
    })
  } catch (error) {
    console.error('IndexedDB deletion failed:', error)
    throw error
  }
}

// Unified storage interface that handles both localStorage and IndexedDB
export async function storeScheduleSummary(sessionId: string, summary: any): Promise<void> {
  try {
    // Try localStorage first (faster access)
    const summaryJson = JSON.stringify(summary)
    console.log('Schedule summary size:', summaryJson.length, 'characters')
    
    if (summaryJson.length < 4 * 1024 * 1024) { // Less than 4MB
      localStorage.setItem('eot-schedule-summary', summaryJson)
      localStorage.removeItem('eot-schedule-metadata') // Clear metadata flag
      console.log('Stored in localStorage')
    } else {
      throw new Error('Data too large for localStorage')
    }
  } catch (error) {
    console.warn('localStorage failed, using IndexedDB:', error)
    
    // Fallback to IndexedDB
    await storeInIndexedDB('eot-schedule-summary', summary)
    
    // Store metadata flag in localStorage
    const metadata = {
      projectName: summary.projectName,
      startDate: summary.startDate,
      endDate: summary.endDate,
      totalActivities: summary.totalActivities,
      criticalActivities: summary.criticalActivities,
      storedInIndexedDB: true
    }
    localStorage.setItem('eot-schedule-metadata', JSON.stringify(metadata))
    localStorage.removeItem('eot-schedule-summary') // Clear any partial data
    console.log('Stored in IndexedDB')
  }
}

export async function getScheduleSummary(): Promise<any | null> {
  try {
    // Check if data is in localStorage
    const summaryJson = localStorage.getItem('eot-schedule-summary')
    if (summaryJson) {
      console.log('Retrieved from localStorage')
      return JSON.parse(summaryJson)
    }
    
    // Check if data is in IndexedDB
    const metadata = localStorage.getItem('eot-schedule-metadata')
    if (metadata) {
      const meta = JSON.parse(metadata)
      if (meta.storedInIndexedDB) {
        console.log('Retrieving from IndexedDB')
        const summary = await getFromIndexedDB('eot-schedule-summary')
        return summary
      }
    }
    
    return null
  } catch (error) {
    console.error('Failed to retrieve schedule summary:', error)
    return null
  }
}

export async function clearScheduleData(): Promise<void> {
  // Clear localStorage
  localStorage.removeItem('eot-session-id')
  localStorage.removeItem('eot-schedule-summary')
  localStorage.removeItem('eot-schedule-metadata')
  localStorage.removeItem('eot-delay-description')
  
  // Clear IndexedDB
  try {
    await deleteFromIndexedDB('eot-schedule-summary')
  } catch (error) {
    console.warn('Failed to clear IndexedDB data:', error)
  }
}