const UUID = /^[\da-f]{8}(-[\da-f]{4}){3}-[\da-f]{12}$/i

export const createUuid = (): string => crypto.randomUUID()

// createUuid が作る形か
export const isUuid = (text: string): boolean => UUID.test(text)
