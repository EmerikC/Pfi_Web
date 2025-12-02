import Model from './model.js';
import UserModel from './user.js'

export default class PostLike extends Model {
    constructor() {
        super();

        this.addField('PostId', 'string');
        this.addField('UserId', 'string');
    }

    bindExtraData(like) {
        this.bind(like, 'UserId', UserModel, 'Name, Avatar');
        return like;
    }
}