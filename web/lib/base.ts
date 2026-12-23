// Every image is addressed relative to the page, so the site works both on a
// GitHub Pages project path and on a domain of its own.
export const asset=(path:string)=>path.replace(/^\//,'')
