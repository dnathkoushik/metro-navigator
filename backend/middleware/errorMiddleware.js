const notFound = (req, res, next) => {
    const error = new Error(`Not Found - ${req.originalUrl}`);
    res.status(404);
    next(error);
};

const errorHandler = (err, req, res, next) => {
    let statusCode = res.statusCode === 200 ? 500 : res.statusCode;
    let message = err.message;
    if (err.name === 'CastError') {           // a malformed id in the URL
        statusCode = 404;
        message = 'Not found';
    } else if (statusCode === 500) {
        console.error(err);
        message = 'Server error';             // no internals in the response
    }
    res.status(statusCode);
    res.json({
        message,
        // stack traces only when explicitly developing, never by default
        stack: process.env.NODE_ENV === 'development' ? err.stack : undefined,
    });
};

module.exports = { notFound, errorHandler };
