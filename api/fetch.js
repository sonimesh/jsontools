'use strict';

const { withApi } = require('../lib/api');
const { handleFetch } = require('../server');

module.exports = withApi(handleFetch);
