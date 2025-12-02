import Model from './model.js';
import UserModel from './user.js';
import PostLikeModel from './postLike.js';

export default class Post extends Model {
    constructor() {
        super(true /* secured Id */);

        this.addField('Title', 'string');
        this.addField('Text', 'string');
        this.addField('Category', 'string');
        this.addField('Image', 'asset');
        this.addField('Date', 'integer');
        this.addField('OwnerId', 'string');

        this.setKey("Title");
    }

    bindExtraData(post) {
        this.join(post, 'Likes', PostLikeModel, UserModel, 'Name, Avatar');
        this.bind(post, 'OwnerId', UserModel, 'Name, Avatar');
        console.log(post);
        return post;
    }
}