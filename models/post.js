import Model from './model.js';
import UserModel from './user.js';
import PostLikeModel from './postLike.js';
import Repository from './repository.js';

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
        // Get all PostLike records for this post to preserve their Ids
        let PostLikeRepository = new Repository(new PostLikeModel());
        let postLikes = PostLikeRepository.findByFilter(like => like.PostId === post.Id);
        
        // Then do the join to get User data (returns { Name: "...", Id: "user-id" })
        this.join(post, 'Likes', PostLikeModel, UserModel, 'Name, Id');
        
        // Now merge the PostLike Ids back into the joined data by matching UserId
        if (post.Likes && postLikes) {
            post.Likes.forEach(like => {
                // The 'Id' field from join is actually the User's Id
                let matchingPostLike = postLikes.find(pl => pl.UserId === like.Id);
                if (matchingPostLike) {
                    like.UserId = like.Id; // Save User's Id as UserId
                    like.Id = matchingPostLike.Id; // Replace with PostLike's Id for deletion
                    like.UserName = like.Name; // Rename Name to UserName for frontend
                    delete like.Name; // Remove original Name field
                }
            });
        }
        
        this.bind(post, 'OwnerId', UserModel, 'Name, Avatar');
        return post;
    }
}