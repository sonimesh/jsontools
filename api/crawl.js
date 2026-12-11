'use strict';

const { withApi } = require('../lib/api');
const { handleCrawl } = require('../server');

module.exports = withApi(handleCrawl);
