'use strict';

const { withApi } = require('../lib/api');
const { handleRedirectChain } = require('../server');

module.exports = withApi(handleRedirectChain);
