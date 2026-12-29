/** Trasforma una coppia `*_async` / `*_finish` in una promessa, senza modificare i prototipi. */
export function call(object, method, finish, ...args) {
    return new Promise((resolve, reject) => {
        object[method](...args, (source, result) => {
            try {
                resolve(source[finish](result));
            } catch (error) {
                reject(error);
            }
        });
    });
}
