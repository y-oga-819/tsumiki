const UUID = /^[\da-f]{8}(-[\da-f]{4}){3}-[\da-f]{12}$/i

// crypto.randomUUID() が作る識別子の形か
export const isUuid = (text: string) => UUID.test(text)
